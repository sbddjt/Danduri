package kr.ohucollect.day;

import android.app.Activity;
import android.Manifest;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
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
    private static final int LOCATION = 2408;
    private static final Pattern COURSE = Pattern.compile(Pattern.quote(SITE) + "/c/[A-Za-z0-9-]{1,64}(?![A-Za-z0-9-])");
    private WebView web;
    private FrameLayout safe;
    private final ExecutorService importRequests = Executors.newSingleThreadExecutor();
    private final ExecutorService coupleRequests = Executors.newSingleThreadExecutor();
    private BetaAccess betaAccess;
    private RecordExport records;
    private String pending;
    private String pendingNotification;
    private static final int PUSH_PERMISSION = 2407;
    private boolean ready;
    private ValueCallback<Uri[]> files;
    private GeolocationPermissions.Callback locationPermission;
    private boolean askedForPreciseLocation;
    private String locationOrigin;
    private byte[] card;
    private static final int SAVE_CARD = 2406;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        betaAccess = new BetaAccess(this);
        safe = new FrameLayout(this);
        safe.setOnApplyWindowInsetsListener((v, insets) -> {
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                         insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        web = new WebView(this);
        setEntranceChrome(false);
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
                if ("GET".equals(request.getMethod()) && (allowedAvatar(url) || allowedEventPoster(url) || allowedMoviePoster(url)))
                    return readPublicImage(url);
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
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                Uri uri = Uri.parse(origin);
                if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getAuthority()) || locationPermission != null) {
                    callback.invoke(origin, false, false);
                    return;
                }
                boolean approximate = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
                        == PackageManager.PERMISSION_GRANTED;
                boolean precise = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)
                        == PackageManager.PERMISSION_GRANTED;
                if (precise || (approximate && askedForPreciseLocation)) {
                    callback.invoke(origin, true, false);
                    return;
                }
                locationOrigin = origin;
                locationPermission = callback;
                askedForPreciseLocation = true;
                requestPermissions(new String[]{ Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION }, LOCATION);
            }

            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> result,FileChooserParams params){
                if (files!=null) files.onReceiveValue(null);
                files=result;
                boolean json=java.util.Arrays.asList(params.getAcceptTypes()).contains("application/json");
                boolean opened = json
                        ? PhotoPicker.openDocument(MapActivity.this, PHOTO_PICKER, "application/json", false)
                        : PhotoPicker.open(MapActivity.this, PHOTO_PICKER,
                                params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE ? 4 : 1);
                if (!opened) {
                    files.onReceiveValue(null);
                    files = null;
                }
                return true;
            }
        });
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::back);
        if(state==null || web.restoreState(state)==null)web.loadUrl(HOME);
        if(state==null) receive(getIntent());
        else pending=state.getString("pending-share");
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request == PUSH_PERMISSION) {
            returnPushToken();
            return;
        }
        if (request != LOCATION || locationPermission == null) return;
        boolean allowed = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        GeolocationPermissions.Callback callback = locationPermission;
        String origin = locationOrigin;
        locationPermission = null;
        locationOrigin = null;
        callback.invoke(origin, allowed, false);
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
    private void setEntranceChrome(boolean welcome) {
        int color = welcome ? Color.rgb(33, 24, 32) : Color.rgb(248, 237, 238);
        safe.setBackgroundColor(color);
        web.setBackgroundColor(color);
        getWindow().setStatusBarColor(color);
        getWindow().setNavigationBarColor(color);
        getWindow().getDecorView().setSystemUiVisibility(welcome ? 0 :
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    }
    private boolean allowedAvatar(Uri uri) {
        String host = uri.getHost();
        return "https".equals(uri.getScheme()) && host != null && host.equals(uri.getAuthority()) &&
            uri.toString().length() <= 400 && (host.endsWith(".googleusercontent.com") ||
            host.endsWith(".kakaocdn.net") || host.endsWith(".pstatic.net"));
    }
    private boolean allowedEventPoster(Uri uri) {
        String query = uri.getEncodedQuery();
        return "https".equals(uri.getScheme()) && "culture.seoul.go.kr".equals(uri.getAuthority())
            && "/cmmn/file/getImage.do".equals(uri.getEncodedPath()) && query != null
            && query.matches("atchFileId=[0-9a-fA-F]{32}&thumb=Y");
    }
    private boolean allowedMoviePoster(Uri uri) {
        String path = uri.getEncodedPath();
        return "https".equals(uri.getScheme()) && "image.tmdb.org".equals(uri.getAuthority())
            && uri.getEncodedQuery() == null && path != null && path.matches("/t/p/w342/[A-Za-z0-9_-]{1,100}\\.jpg");
    }
    private WebResourceResponse readPublicImage(Uri uri) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection)new URL(uri.toString()).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(2500);
            conn.setReadTimeout(3000);
            String type = conn.getContentType();
            if (conn.getResponseCode() != 200 || type == null) return missing();
            String mime = type.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
            if ("image/jpg".equals(mime)) mime = "image/jpeg";
            if (!mime.matches("image/(jpeg|png|webp|gif)")) return missing();
            try (InputStream input = conn.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[4096];
                for (int len; (len = input.read(buffer)) >= 0;) {
                    if (out.size() + len > 512_000) return missing();
                    out.write(buffer, 0, len);
                }
                return new WebResourceResponse(mime, null,
                    new ByteArrayInputStream(out.toByteArray()));
            }
        } catch (java.io.IOException e) { return missing(); }
        finally { if (conn != null) conn.disconnect(); }
    }
    @Override protected void onResume() {
        super.onResume();
        if (ready && web != null) web.evaluateJavascript("window.danduriResume?.()", null);
    }
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);receive(intent);}
    private void receive(Intent i) {
        if(i==null)return;
        if (PushNotifications.ACTION.equals(i.getAction())) {
            Uri target = i.getData();
            if (target != null && "danduri-push".equals(target.getScheme()) && "feedback".equals(target.getHost())
                    && target.getPathSegments().isEmpty()) {
                pendingNotification = "feedback";
                deliver();
            } else if (target != null && "danduri-push".equals(target.getScheme()) && "proposal".equals(target.getHost())) {
                java.util.List<String> path = target.getPathSegments();
                if (path.size() == 2 && path.get(0).matches("[a-zA-Z0-9-]{2,80}") && path.get(1).matches("[a-f0-9]{64}")) {
                    pendingNotification = path.get(0) + ":" + path.get(1);
                    deliver();
                }
            }
            return;
        }
        if (Intent.ACTION_VIEW.equals(i.getAction()) && acceptSocialReturn(i.getData())) return;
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
    private boolean acceptSocialReturn(Uri uri) {
        if (uri == null || !"danduri-auth".equals(uri.getScheme()) || !"return".equals(uri.getAuthority())
            || !"/session".equals(uri.getPath())) return false;
        android.content.SharedPreferences pendingLogin = getSharedPreferences("social_pending", MODE_PRIVATE);
        String verifier = pendingLogin.getString("verifier", "");
        String code = uri.getQueryParameter("code");
        if (code == null || !code.matches("[0-9a-f]{48}") || !verifier.matches("[0-9a-f]{48}")
            || pendingLogin.getLong("expires", 0) < System.currentTimeMillis()
            || BuildConfig.BETA_ANALYSIS_HOST.isEmpty()) return true;
        coupleRequests.execute(() -> sendImportRequest(0, "{\"action\":\"socialRedeem\",\"code\":\""
            + code + "\",\"verifier\":\"" + verifier + "\"}", "couple"));
        return true;
    }
    private void launchSocial(String provider) {
        byte[] random = new byte[24];
        new java.security.SecureRandom().nextBytes(random);
        String verifier = hex(random);
        try {
            String challenge = hex(java.security.MessageDigest.getInstance("SHA-256")
                .digest(verifier.getBytes(StandardCharsets.US_ASCII)));
            getSharedPreferences("social_pending", MODE_PRIVATE).edit().putString("verifier", verifier)
                .putLong("expires", System.currentTimeMillis() + 600_000L).commit();
            launchExternal("https://" + BuildConfig.BETA_ANALYSIS_HOST + "/v1/social/" + provider
                + "/start?native=" + challenge);
        } catch (java.security.NoSuchAlgorithmException e) {
            Toast.makeText(this, "로그인을 시작할 수 없어요.", Toast.LENGTH_SHORT).show();
        }
    }
    private static String hex(byte[] bytes) {
        StringBuilder value = new StringBuilder(bytes.length * 2);
        for (byte item : bytes) value.append(Character.forDigit((item & 255) >> 4, 16))
            .append(Character.forDigit(item & 15, 16));
        return value.toString();
    }
    private static int length(CharSequence value) {
        return value == null ? 0 : value.length();
    }
    private void deliver() {
        if (!ready) return;
        if (pendingNotification != null) {
            String target = pendingNotification;
            pendingNotification = null;
            web.evaluateJavascript("window.danduriNotification?.(" + JSONObject.quote(target) + ")", null);
        }
        if (pending != null) {
            String text = pending;
            pending = null;
            web.evaluateJavascript("window.danduriReceive(" + JSONObject.quote(text)
                    .replace("\u2028", "\\u2028").replace("\u2029", "\\u2029") + ")", null);
        }
    }

    private void returnPushToken() {
        DanduriPushService.token(this, token -> runOnUiThread(() -> {
            if (ready && !isDestroyed()) web.evaluateJavascript("window.danduriPushToken?.(" + JSONObject.quote(token) + ")", null);
        }));
    }
    private void openCouple(Uri uri,boolean localAction){startActivityForResult(new Intent(this,CoupleActivity.class).setData(uri).putExtra("pickedHere",localAction),COUPLE);}
    private void launchExternal(String u){
        Uri uri=Uri.parse(u);
        if(CoupleActivity.isHub(uri)){openCouple(uri,true);return;}
        if(!"https".equals(uri.getScheme()) || uri.getHost()==null || HOST.equals(uri.getHost()))return;
        try {startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(ActivityNotFoundException e){Toast.makeText(this,"이 링크를 열 앱이 없어요.",Toast.LENGTH_SHORT).show();}
    }
    private final class Bridge {
        @JavascriptInterface public String appVersion() { return BuildConfig.VERSION_NAME; }

        @JavascriptInterface public String coupleWebOrigin() {
            return BuildConfig.BETA_ANALYSIS_HOST.isEmpty() ? "" : "https://" + BuildConfig.BETA_ANALYSIS_HOST;
        }
        @JavascriptInterface public boolean pushAvailable() { return DanduriPushService.configured(); }
        @JavascriptInterface public boolean pushGranted() { return PushNotifications.allowed(MapActivity.this); }
        @JavascriptInterface public void pushToken(boolean prompt) {
            runOnUiThread(() -> {
                if (prompt && DanduriPushService.configured() && Build.VERSION.SDK_INT >= 33
                        && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PUSH_PERMISSION);
                else returnPushToken();
            });
        }
        @JavascriptInterface public void pushScope(String space) {
            if (space != null && (space.isEmpty() || space.matches("[a-zA-Z0-9-]{2,80}")))
                runOnUiThread(() -> PushNotifications.updateScope(MapActivity.this, space));
        }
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
            if (!remoteAnalysisAvailable() || (payload != null && payload.length() > 450_000)
                || importRequests.isShutdown()) return;
            coupleRequests.execute(() -> sendImportRequest(requestId, payload, "couple"));
        }
        @JavascriptInterface public void startSocial(String provider) {
            if (remoteAnalysisAvailable() && provider != null && provider.matches("google|kakao|naver"))
                runOnUiThread(() -> launchSocial(provider));
        }
        @JavascriptInterface public void setWelcomeChrome(boolean welcome) {
            runOnUiThread(() -> { if (!isDestroyed()) setEntranceChrome(welcome); });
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
        @JavascriptInterface public void feedbackEmail(String address, String message) {
            if (address == null || address.length() > 254 ||
                !address.matches("[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}") ||
                message == null || message.length() > 1200) return;
            runOnUiThread(() -> {
                Uri uri = Uri.parse("mailto:" + address + "?subject=" + Uri.encode("단둘이 오류 및 개선 의견")
                    + "&body=" + Uri.encode(message));
                try { startActivity(new Intent(Intent.ACTION_SENDTO, uri)); }
                catch (ActivityNotFoundException error) {
                    Toast.makeText(MapActivity.this, "메일을 보낼 앱이 없어요.", Toast.LENGTH_SHORT).show();
                }
            });
        }
        @JavascriptInterface public void share(String u){
            if (u == null || u.length() >= 12000) return;
            boolean invite = u.matches(Pattern.quote("https://" + BuildConfig.BETA_ANALYSIS_HOST + "/together/#invite=") + "[a-f0-9]{48}");
            String body = invite ? "단둘이 커플 초대\n" + u + "\n\n초대 코드: " + u.substring(u.length() - 48)
                + "\n링크에서 로그인이 다시 나오면, 홈 화면 단둘이의 프로필 → 커플 연결에 코드를 붙여넣어 주세요." : u;
            if (invite || u.startsWith(SITE+"/together/"))
                runOnUiThread(()->startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND)
                    .setType("text/plain").putExtra(Intent.EXTRA_TEXT,body),invite?"커플 초대 공유":"코스 링크 공유")));
        }
        @JavascriptInterface public void copyCoupleInvite(String code) {
            if (code == null || !code.matches("[a-f0-9]{48}")) return;
            runOnUiThread(() -> {
                ClipboardManager clipboard = getSystemService(ClipboardManager.class);
                if (clipboard != null) clipboard.setPrimaryClip(ClipData.newPlainText("단둘이 초대 코드", code));
            });
        }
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
        boolean course = "course".equals(kind);
        HttpURLConnection connection = null;
        String result = "";
        int status = 0;
        try {
            String host = BuildConfig.BETA_ANALYSIS_HOST;
            String origin = host.isEmpty() ? "http://127.0.0.1:8765" : "https://" + host;
            String cookie = host.isEmpty() ? null : CookieManager.getInstance().getCookie(origin);
            String code = host.isEmpty() || couple || (cookie != null && cookie.contains("__Host-danduri_couple="))
                ? "" : betaAccess.read();
            URL endpoint = new URL(origin + (couple ? "/v1/couple" : events ? "/v1/events"
                : course ? "/v1/courses/recommend" : "/v1/imports/analyze"));
            connection = (HttpURLConnection) endpoint.openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(host.isEmpty() ? 2000 : 7000);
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
            status = connection.getResponseCode();
            if (couple) {
                String updated = connection.getHeaderField("Set-Cookie");
                if (updated != null && updated.startsWith("__Host-danduri_couple=")) {
                    CookieManager.getInstance().setCookie(origin, updated);
                    CookieManager.getInstance().flush();
                }
            } else if (!course && (status == 401 || status == 403)) result = "{\"reason\":\"beta_access_required\"}";
            if (status == 200 || couple || course || status == 403) {
                try (InputStream input = status < 400 ? connection.getInputStream() : connection.getErrorStream();
                     ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                    if (input == null) throw new java.io.IOException("Empty response");
                    byte[] buffer = new byte[4096];
                    for (int size; (size = input.read(buffer)) != -1;) {
                        if (output.size() + size > (events || couple ? 1_048_576 : 65_536)) throw new java.io.IOException("Response too large");
                        output.write(buffer, 0, size);
                    }
                    String body = output.toString(StandardCharsets.UTF_8.name());
                    if (course && status != 200) {
                        result = courseFailure(status, body, "");
                    } else if (!couple && status == 403) {
                        if (body.contains("couple_not_enabled")) result = "{\"reason\":\"couple_not_enabled\"}";
                    } else result = body;
                }
            }
        } catch (java.net.SocketTimeoutException timeout) {
            if (course) result = courseFailure(status, "", "course_timeout");
        } catch (java.io.IOException ignored) {
            // The UI keeps the local draft and offers other input methods on failure.
            if (course) result = courseFailure(status, "", status == 0 ? "provider_unavailable" : "course_response_error");
        } finally {
            if (connection != null) connection.disconnect();
        }
        if (couple && requestId == 0) {
            boolean success;
            try { success = new JSONObject(result).optBoolean("ok"); }
            catch (org.json.JSONException ignored) { success = false; }
            if (success) getSharedPreferences("social_pending", MODE_PRIVATE).edit().clear().apply();
            final boolean redeemed = success;
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                if (redeemed) {
                    if (ready) web.evaluateJavascript("window.danduriSocialReturn?.()", null);
                } else Toast.makeText(this, "로그인 연결을 완료하지 못했어요. 다시 시도해 주세요.", Toast.LENGTH_SHORT).show();
            });
            return;
        }
        returnAnalysisResult(requestId, result, kind);
    }

    private static String courseFailure(int status, String body, String reason) {
        if (reason.isEmpty()) {
            String detail = "";
            try { detail = new JSONObject(body).optString("detail"); }
            catch (org.json.JSONException ignored) { }
            if ("couple_not_enabled".equals(detail)) reason = detail;
            else if (status == 401 || status == 403) reason = "beta_access_required";
            else if (status == 413 || status == 422) reason = "invalid_input";
            else if (status == 429) reason = "ai_quota_reached";
            else reason = "provider_unavailable";
        }
        return "{\"status\":\"unavailable\",\"reason\":" + JSONObject.quote(reason) + ",\"http_status\":" + status + "}";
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
    @Override protected void onDestroy(){importRequests.shutdownNow();coupleRequests.shutdownNow();records.dispose();if(files!=null){files.onReceiveValue(null);files=null;}web.removeJavascriptInterface("DanduriNative");web.destroy();super.onDestroy();}
}
