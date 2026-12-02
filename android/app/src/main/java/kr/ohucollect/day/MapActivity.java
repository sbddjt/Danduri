package kr.ohucollect.day;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.EditText;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;
import org.json.JSONObject;

/** Offline map application. The only WebView origin is the read-only, packaged UI. */
public final class MapActivity extends Activity {
    private static final String HOST = "danduri.invalid";
    private static final String HOME = "https://" + HOST + "/together/index.html";
    private static final String SITE = "https://ohu-collect-seoul.pithyemu2.chatgpt.site";
    private static final int COUPLE = 2407;
    private static final int PHOTO_PICKER = 2405;
    private static final Pattern COURSE = Pattern.compile(Pattern.quote(SITE) + "/c/[A-Za-z0-9-]{1,64}(?![A-Za-z0-9-])");
    private WebView web;
    private final ExecutorService importRequests = Executors.newSingleThreadExecutor();
    private BetaAccess betaAccess;
    private RecordExport records;
    private String pending;
    private boolean ready;
    private ValueCallback<Uri[]> files;
    private byte[] card;
    private static final int SAVE_CARD = 2406;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        betaAccess = new BetaAccess(this);
        FrameLayout safe = new FrameLayout(this);
        safe.setBackgroundColor(Color.rgb(255, 252, 247));
        safe.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                         insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        web = new WebView(this);
        records = new RecordExport(this, web, HOME);
        safe.addView(web, new FrameLayout.LayoutParams(-1,-1));
        setContentView(safe);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        web.addJavascriptInterface(new Bridge(), "DanduriNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                Uri url=request.getUrl(); String path=url.getPath();
                // Public read-only feeds only. Never forward cookies, private account requests, or arbitrary URLs.
                if("https".equals(url.getScheme()) && HOST.equals(url.getHost()) && url.getPort()==-1 && url.getEncodedQuery()==null && "GET".equals(request.getMethod())
                    && ("/api/courses".equals(path)||"/api/place-provider".equals(path)))return readPublic(path);
                if (!"https".equals(url.getScheme()) || !HOST.equals(url.getHost()) || url.getPort()!=-1 || path==null || !path.matches("/together/[a-zA-Z0-9._/-]+") || path.contains(".."))
                    return missing();
                try {
                    String ext=path.substring(path.lastIndexOf('.')+1).toLowerCase(Locale.ROOT);
                    String type;
                    switch(ext) {
                        case "html": type="text/html";break;
                        case "js": type="application/javascript";break;
                        case "css": type="text/css";break;
                        case "svg": type="image/svg+xml";break;
                        case "webp": type="image/webp";break;
                        case "png": type="image/png";break;
                        case "woff2": type="font/woff2";break;
                        case "json": type="application/json";break;
                        default:type="text/plain";
                    }
                    InputStream stream=getAssets().open(path.substring(1));
                    return new WebResourceResponse(type,type.startsWith("image/")||type.startsWith("font/")?null:"UTF-8",stream);
                } catch(Exception ex){return missing();}
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                if (req.isForMainFrame() && records.handles(req.getUrl())) { records.start(); return true; }
                if (req.isForMainFrame()&&HOME.equals(req.getUrl().toString().split("#",2)[0])) return false;
                if(req.isForMainFrame() && req.hasGesture()) launchExternal(req.getUrl().toString());
                return true;
            }
            @Override public void onPageFinished(WebView v,String url) {
                if(HOME.equals(url.split("#",2)[0])) {ready=true; deliver();}
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> result,FileChooserParams params){
                if (files!=null) files.onReceiveValue(null);
                files=result;
                boolean json=java.util.Arrays.asList(params.getAcceptTypes()).contains("application/json");
                Intent photo=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(json?"application/json":"image/*");
                if (!json && params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                    photo.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }
                try { startActivityForResult(photo,PHOTO_PICKER); } catch(ActivityNotFoundException e){files.onReceiveValue(null);files=null;}
                return true;
            }
        });
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::back);
        if(state==null || web.restoreState(state)==null)web.loadUrl(HOME);
        if(state==null) receive(getIntent());
        else pending=state.getString("pending-share");
    }
    private WebResourceResponse readPublic(String path){
        javax.net.ssl.HttpsURLConnection conn=null;
        try{
            conn=(javax.net.ssl.HttpsURLConnection)new java.net.URL(SITE+path).openConnection();
            conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(3500);conn.setReadTimeout(5000);
            conn.setRequestProperty("Accept","application/json");
            if(conn.getResponseCode()!=200 || !String.valueOf(conn.getContentType()).contains("application/json"))return missing();
            try(InputStream input=conn.getInputStream();java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream()){
                byte[] part=new byte[8192];int n;
                while((n=input.read(part))!=-1){if(out.size()+n>600000)return missing();out.write(part,0,n);}
                return new WebResourceResponse("application/json","UTF-8",200,"OK",java.util.Collections.singletonMap("Cache-Control","no-store"),new ByteArrayInputStream(out.toByteArray()));
            }
        }catch(Exception e){return missing();}finally{if(conn!=null)conn.disconnect();}
    }
    private WebResourceResponse missing(){return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",java.util.Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);receive(intent);}
    private void receive(Intent i) {
        if(i==null)return;
        if(Intent.ACTION_VIEW.equals(i.getAction()) && CoupleActivity.isHub(i.getData())){openCouple(i.getData(),false);return;}
        if(!Intent.ACTION_SEND.equals(i.getAction()))return;
        CharSequence extra = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
        ClipData clip = i.getClipData();
        CharSequence clipText = clip == null || clip.getItemCount() == 0 ? null : clip.getItemAt(0).getText();
        String caption=i.getStringExtra(Intent.EXTRA_SUBJECT);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            android.util.Log.d("DanduriShare", "textLength=" + length(extra)
                + " subjectLength=" + length(caption) + " clipTextLength=" + length(clipText)
                + " stream=" + i.hasExtra(Intent.EXTRA_STREAM));
        }
        String t = extra == null ? "" : extra.toString().trim();
        if (length(clipText) > 0 && !t.contains(clipText)) {
            String additional = clipText.toString().trim();
            if (t.isEmpty() || additional.contains(t)) t = additional;
            else t += "\n" + additional.substring(0, Math.min(4000, additional.length()));
        }
        if (t.isEmpty() || t.length() > 12000) return;
        if(caption!=null && !caption.isEmpty() && !t.contains(caption))t=(caption.length()>1000?caption.substring(0,1000):caption)+"\n"+t;
        if (COURSE.matcher(t).find()) {
            startActivity(new Intent(this,MainActivity.class).setAction(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,t));
        } else {pending=t;deliver();}
    }
    private static int length(CharSequence value) {
        return value == null ? 0 : value.length();
    }
    private void deliver(){if(ready && pending!=null){String s=pending;pending=null;web.evaluateJavascript("window.danduriReceive("+JSONObject.quote(s).replace("\u2028","\\u2028").replace("\u2029","\\u2029")+")",null);}}
    private void openCouple(Uri uri,boolean localAction){startActivityForResult(new Intent(this,CoupleActivity.class).setData(uri).putExtra("pickedHere",localAction),COUPLE);}
    private void launchExternal(String u){
        Uri uri=Uri.parse(u);
        if(CoupleActivity.isHub(uri)){openCouple(uri,true);return;}
        if(!"https".equals(uri.getScheme()) || uri.getHost()==null || HOST.equals(uri.getHost()))return;
        try {startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(ActivityNotFoundException e){Toast.makeText(this,"이 링크를 열 앱이 없어요.",Toast.LENGTH_SHORT).show();}
    }
    private final class Bridge {
        @JavascriptInterface public boolean analysisAvailable() {
            return remoteAnalysisAvailable() || (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        }
        @JavascriptInterface public boolean remoteAnalysisAvailable() {
            return !BuildConfig.BETA_ANALYSIS_HOST.isEmpty();
        }
        @JavascriptInterface public void configureBetaAccess() {
            if (remoteAnalysisAvailable()) runOnUiThread(() -> openBetaAccess());
        }
        @JavascriptInterface public void analyzeImport(int requestId, String payload) {
            if (!analysisAvailable() || payload == null || payload.length() > 4_030_000
                || importRequests.isShutdown()) return;
            importRequests.execute(() -> sendImportRequest(requestId, payload, "import"));
        }
        @JavascriptInterface public void loadEvents(int requestId) {
            if (!remoteAnalysisAvailable() || importRequests.isShutdown()) return;
            importRequests.execute(() -> sendImportRequest(requestId, null, "events"));
        }
        @JavascriptInterface public void coupleRequest(int requestId, String payload) {
            if (!remoteAnalysisAvailable() || (payload != null && payload.length() > 32_000)
                || importRequests.isShutdown()) return;
            importRequests.execute(() -> sendImportRequest(requestId, payload, "couple"));
        }
        @JavascriptInterface public void recommendCourse(int requestId, String payload) {
            if (!remoteAnalysisAvailable() || payload == null || payload.length() > 4096 || importRequests.isShutdown()) return;
            importRequests.execute(() -> sendImportRequest(requestId, payload, "course"));
        }
        @JavascriptInterface public void pasteCaption() {
            runOnUiThread(() -> {
                String current = web.getUrl();
                if (isFinishing() || current == null || !HOME.equals(current.split("#", 2)[0])) return;
                ClipboardManager clipboard = getSystemService(ClipboardManager.class);
                ClipData clip = clipboard == null ? null : clipboard.getPrimaryClip();
                CharSequence text = clip == null || clip.getItemCount() == 0 ? null : clip.getItemAt(0).getText();
                String value = text == null ? "" : text.subSequence(0, Math.min(text.length(), 500)).toString();
                web.evaluateJavascript("window.danduriPasteCaption(" + JSONObject.quote(value)
                    .replace("\u2028", "\\u2028").replace("\u2029", "\\u2029") + ")", null);
            });
        }
        @JavascriptInterface public void open(String u){if(u!=null&&u.length()<24000)runOnUiThread(()->launchExternal(u));}
        @JavascriptInterface public void share(String u){if(u!=null&&u.length()<12000&&u.startsWith(SITE+"/together/"))runOnUiThread(()->startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,u),"코스 링크 공유")));}
        @JavascriptInterface public void saveImage(String raw){
            if(raw==null||raw.length()>3500000)return;
            try{
                byte[] bytes=android.util.Base64.decode(raw, android.util.Base64.DEFAULT);
                if(bytes.length<8 || bytes[0]!=(byte)0x89 || bytes[1]!=0x50 || bytes[2]!=0x4e || bytes[3]!=0x47)return;
                runOnUiThread(()->{card=bytes;try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/png").putExtra(Intent.EXTRA_TITLE,"Danduri-course.png"),SAVE_CARD);}catch(ActivityNotFoundException e){card=null;Toast.makeText(MapActivity.this,"이미지 저장 앱을 열 수 없어요.",Toast.LENGTH_SHORT).show();}});
            }catch(IllegalArgumentException ignored){}
        }
        @JavascriptInterface public void legacy(String tab){if("diary".equals(tab)||"plans".equals(tab)||"discover".equals(tab))runOnUiThread(()->startActivity(new Intent(MapActivity.this,MainActivity.class).putExtra("section",tab)));}
    }
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==RecordExport.CREATE){ records.result(result,data);return; }if(request==COUPLE){
        if(result==RESULT_OK&&data!=null){String tab=data.getStringExtra("section");
            if(tab!=null&&tab.length()<16000)web.evaluateJavascript("window.danduriNavigate && window.danduriNavigate("+JSONObject.quote(tab)+")",null);}
        return;
    }if(request==SAVE_CARD){byte[] bytes=card;card=null;if(bytes!=null&&result==RESULT_OK&&data!=null&&data.getData()!=null&&"content".equals(data.getData().getScheme())){try(java.io.OutputStream os=getContentResolver().openOutputStream(data.getData())){if(os!=null)os.write(bytes);Toast.makeText(this,"이미지 카드를 저장했어요.",Toast.LENGTH_SHORT).show();}catch(Exception e){Toast.makeText(this,"파일을 저장할 수 없어요.",Toast.LENGTH_SHORT).show();}}return;}
        if (request == PHOTO_PICKER && files != null) {
            ValueCallback<Uri[]> callback = files;
            files = null;
            java.util.LinkedHashSet<Uri> selected = new java.util.LinkedHashSet<>();
            if (result == RESULT_OK && data != null) {
                addDocument(selected, data.getData());
                ClipData clip = data.getClipData();
                if (clip != null) {
                    for (int i = 0; i < clip.getItemCount() && selected.size() <= 4; i++) {
                        addDocument(selected, clip.getItemAt(i).getUri());
                    }
                }
            }
            if (selected.size() > 4) Toast.makeText(this, "스크린샷을 최대 4장 골라 주세요.", Toast.LENGTH_SHORT).show();
            callback.onReceiveValue(selected.isEmpty() || selected.size() > 4 ? null : selected.toArray(new Uri[0]));
        }
    }
    private static void addDocument(java.util.Set<Uri> selected, Uri uri) {
        if (uri != null && "content".equals(uri.getScheme())) selected.add(uri);
    }
    private void back(){if(!ready){finish();return;}web.evaluateJavascript("Boolean(window.danduriBack && window.danduriBack())",value->{if(!"true".equals(value))finish();});}
    @Override protected void onSaveInstanceState(Bundle out){super.onSaveInstanceState(out);web.saveState(out);if(pending!=null)out.putString("pending-share",pending);}
    @Override public void onBackPressed(){back();}
    private void sendImportRequest(int requestId, String payload, String kind) {
        boolean events = "events".equals(kind);
        boolean couple = "couple".equals(kind);
        HttpURLConnection connection = null;
        String result = "";
        try {
            String host = BuildConfig.BETA_ANALYSIS_HOST;
            String origin = host.isEmpty() ? "http://127.0.0.1:8765" : "https://" + host;
            String cookie = host.isEmpty() ? null : CookieManager.getInstance().getCookie(origin);
            String code = host.isEmpty() || couple || (cookie != null && cookie.contains("__Host-danduri_couple="))
                ? "" : betaAccess.read();
            URL endpoint = new URL(origin + (couple ? "/v1/couple" : events ? "/v1/events"
                : "course".equals(kind) ? "/v1/courses/recommend" : "/v1/imports/analyze"));
            connection = (HttpURLConnection) endpoint.openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(2000);
            connection.setReadTimeout(host.isEmpty() ? 45000 : 90000);
            if (!code.isEmpty()) connection.setRequestProperty("Authorization", "Bearer " + code);
            if (cookie != null) connection.setRequestProperty("Cookie", cookie);
            if (payload != null) {
                connection.setRequestMethod("POST");
                connection.setRequestProperty("Content-Type", "application/json");
                connection.setRequestProperty("Origin", origin);
                connection.setDoOutput(true);
                byte[] request = payload.getBytes(StandardCharsets.UTF_8);
                connection.setFixedLengthStreamingMode(request.length);
                try (OutputStream output = connection.getOutputStream()) { output.write(request); }
            }
            int status = connection.getResponseCode();
            if (couple) {
                String updated = connection.getHeaderField("Set-Cookie");
                if (updated != null && updated.startsWith("__Host-danduri_couple=")) {
                    CookieManager.getInstance().setCookie(origin, updated);
                    CookieManager.getInstance().flush();
                }
            } else if (status == 401 || status == 403) result = "{\"reason\":\"beta_access_required\"}";
            if (status == 200 || couple || status == 403) {
                try (InputStream input = status < 400 ? connection.getInputStream() : connection.getErrorStream();
                     ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                    if (input == null) throw new java.io.IOException("Empty response");
                    byte[] buffer = new byte[4096];
                    for (int size; (size = input.read(buffer)) != -1;) {
                        if (output.size() + size > (events || couple ? 1_048_576 : 65_536)) throw new java.io.IOException("Response too large");
                        output.write(buffer, 0, size);
                    }
                    String body = output.toString(StandardCharsets.UTF_8.name());
                    if (!couple && status == 403) {
                        if (body.contains("couple_not_enabled")) result = "{\"reason\":\"couple_not_enabled\"}";
                    } else result = body;
                }
            }
        } catch (java.io.IOException ignored) {
            // The UI keeps the local draft and offers other input methods on failure.
        } finally {
            if (connection != null) connection.disconnect();
        }
        returnAnalysisResult(requestId, result, kind);
    }
    private void returnAnalysisResult(int requestId, String response, String kind) {
        runOnUiThread(() -> {
            if (isDestroyed() || web.getUrl() == null || !web.getUrl().split("#", 2)[0].equals(HOME)) return;
            String quoted = JSONObject.quote(response).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
            String callback = "couple".equals(kind) ? "window.danduriCoupleResult"
                : "events".equals(kind) ? "window.danduriEventsResult" : "course".equals(kind)
                  ? "window.danduriCourseResult" : "window.danduriImportResult";
            web.evaluateJavascript(callback + "(" + requestId + "," + quoted + ")", null);
        });
    }
    private void openBetaAccess() {
        if (isFinishing() || isDestroyed()) return;
        EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        input.setHint("내 베타 연결 코드");
        AlertDialog dialog = new AlertDialog.Builder(this).setTitle("원격 베타 연결")
            .setMessage("받은 코드로 분석 서버에 연결해요. 커플 계정 비밀번호는 그대로 사용하세요.")
            .setView(input).setNegativeButton("취소", null)
            .setNeutralButton("연결 해제", (ignored, button) -> betaAccess.clear())
            .setPositiveButton("연결", null).create();
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button -> {
            String value = input.getText().toString().trim();
            if (!value.matches("[A-Za-z0-9_-]{32,120}") || !betaAccess.save(value)) {
                input.setError("베타 연결 코드를 다시 확인해 주세요.");
                return;
            }
            dialog.dismiss();
            web.evaluateJavascript("window.danduriRetryRemoteImport?.()", null);
        }));
        dialog.show();
    }
    @Override protected void onDestroy(){importRequests.shutdownNow();records.dispose();if(files!=null){files.onReceiveValue(null);files=null;}web.removeJavascriptInterface("DanduriNative");web.destroy();super.onDestroy();}
}
