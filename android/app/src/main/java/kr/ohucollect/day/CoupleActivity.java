package kr.ohucollect.day;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.util.Collections;

/** First-party account view. It never receives the packaged interface's native JavaScript bridge. */
public final class CoupleActivity extends Activity {
    static final String HOST = "ohu-collect-seoul.pithyemu2.chatgpt.site";
    static final String SITE = "https://" + HOST;
    static final String HUB = SITE + "/together/us.html";
    private static final int PICK_PHOTO = 41;
    private WebView web;
    private RecordExport records;
    private LinearLayout trouble;
    private String lastPage;
    private boolean pickedHere;
    private ValueCallback<Uri[]> picker;
    static boolean firstParty(Uri uri) {
        return uri != null && "https".equals(uri.getScheme()) && HOST.equals(uri.getHost())
                && uri.getPort() == -1 && uri.getUserInfo() == null;
    }
    static boolean isHub(Uri uri) {
        if (!firstParty(uri)) return false;
        String path = uri.getPath();
        return "/us".equals(path) || "/together/us".equals(path) || "/together/us.html".equals(path);
    }
    private boolean offlineHome(Uri uri) {
        String p=uri.getPath();
        return firstParty(uri) && ("/together/".equals(p) || "/together/index.html".equals(p));
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        Uri incoming=getIntent().getData();
        pickedHere=state==null && getIntent().getBooleanExtra("pickedHere",false) && isHub(incoming) && incoming.getEncodedFragment()!=null && incoming.getEncodedFragment().startsWith("bring=");
        lastPage=isHub(incoming) ? incoming.toString() : HUB;
        FrameLayout root=new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(255,252,247));
        root.setOnApplyWindowInsetsListener((v,insets)->{
            v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                         insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets;
        });
        web=new WebView(this);
        records=new RecordExport(this,web,SITE+"/together/us.html");root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        trouble=new LinearLayout(this);
        trouble.setOrientation(LinearLayout.VERTICAL);trouble.setPadding(40,72,40,40);
        trouble.setBackgroundColor(Color.rgb(255,252,247));trouble.setVisibility(View.GONE);
        TextView text=new TextView(this);text.setText("공동 공간에 연결할 수 없어요.\n인터넷 연결을 확인해 주세요.");text.setTextSize(19);trouble.addView(text);
        Button retry=new Button(this);retry.setText("다시 연결");retry.setOnClickListener(v->{trouble.setVisibility(View.GONE);web.loadUrl(lastPage);});trouble.addView(retry);
        Button local=new Button(this);local.setText("내 휴대폰 보관함으로");local.setOnClickListener(v->returnLocal("saved"));trouble.addView(local);
        root.addView(trouble,new FrameLayout.LayoutParams(-1,-1));setContentView(root);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true); settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false); settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setUserAgentString(settings.getUserAgentString()+" DanduriAndroid/0.5.0");
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r) {
                if(!r.isForMainFrame()) return true;
                Uri u=r.getUrl();
                if(records.handles(u)){records.start();return true;}
                if(offlineHome(u)){
                    String frag=u.getEncodedFragment();
                    if(frag!=null && (frag.startsWith("viewmap=")||frag.startsWith("course="))){
                        returnLocal(frag.length()<16000 ? frag : "home");
                    }else returnLocal(frag);
                    return true;
                }
                if(firstParty(u) && !"/signin-with-chatgpt".equals(u.getPath()) && !"/signout-with-chatgpt".equals(u.getPath()))return false;
                if(r.hasGesture() && "https".equals(u.getScheme()) && u.getUserInfo()==null){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(ActivityNotFoundException ignored){}
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri u=r.getUrl();
                if(firstParty(u) || "blob".equals(u.getScheme()) || "data".equals(u.getScheme())) return null;
                return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView v,String url){
                if(isHub(Uri.parse(url))) {
                    lastPage=url;
                    if(pickedHere){pickedHere=false;v.evaluateJavascript("window.danduriConfirmLocalTransfer && window.danduriConfirmLocalTransfer()",null);}
                }
                CookieManager.getInstance().flush();
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){
                if(req.isForMainFrame()) trouble.setVisibility(View.VISIBLE);
            }
            @Override public void onReceivedSslError(WebView v,SslErrorHandler handler,android.net.http.SslError e){
                handler.cancel();trouble.setVisibility(View.VISIBLE);
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> result,FileChooserParams params){
                if(!firstParty(Uri.parse(v.getUrl()==null?"":v.getUrl()))) return false;
                if(picker!=null)picker.onReceiveValue(null);picker=result;
                Intent photo=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try{startActivityForResult(photo,PICK_PHOTO);}catch(ActivityNotFoundException e){picker.onReceiveValue(null);picker=null;}
                return true;
            }
        });
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::back);
        if(state==null || web.restoreState(state)==null)web.loadUrl(lastPage);
    }
    private void returnLocal(String section){
        String target=section==null?"home":section;
        if (!target.matches("home|map|us|saved|plans|diary") && !target.startsWith("viewmap=") && !target.startsWith("course="))target="home";
        setResult(RESULT_OK,new Intent().putExtra("section",target));finish();
    }
    private void back(){
        if(trouble.getVisibility()==View.VISIBLE){finish();return;}
        web.evaluateJavascript("Boolean(window.danduriDuoBack && window.danduriDuoBack())",v->{
            if(!"true".equals(v)){if(web.canGoBack())web.goBack();else finish();}
        });
    }
    @Override public void onBackPressed(){back();}
    @Override protected void onSaveInstanceState(Bundle state){super.onSaveInstanceState(state);web.saveState(state);}
    @Override protected void onPause(){CookieManager.getInstance().flush();super.onPause();}
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==RecordExport.CREATE){records.result(result,data);return;}
        if(code!=PICK_PHOTO||picker==null)return;
        java.util.ArrayList<Uri> files=new java.util.ArrayList<>();
        if(result==RESULT_OK && data!=null){
            if(data.getClipData()!=null){
                for(int i=0;i<Math.min(3,data.getClipData().getItemCount());i++){
                    Uri f=data.getClipData().getItemAt(i).getUri();if(f!=null&&"content".equals(f.getScheme()))files.add(f);
                }
            }else if(data.getData()!=null&&"content".equals(data.getData().getScheme()))files.add(data.getData());
        }
        picker.onReceiveValue(files.isEmpty()?null:files.toArray(new Uri[0]));picker=null;
    }
    @Override protected void onDestroy(){records.dispose();if(picker!=null)picker.onReceiveValue(null);web.destroy();super.onDestroy();}
}
