package kr.ohucollect.day;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.webkit.WebView;
import android.widget.Toast;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.OutputStream;
import org.json.JSONObject;
import org.json.JSONTokener;

/** Exports only a user-prepared first-party JSON file via Android's document picker. */
final class RecordExport {
    static final int CREATE = 2410;
    private static final int CHUNK = 48 * 1024;
    private static final int MAX_BASE64 = 44739244;
    private final Activity owner;
    private final WebView view;
    private final String sourcePage;
    private File temp;
    private FileOutputStream stage;
    private boolean busy;

    RecordExport(Activity owner, WebView view, String sourcePage) {
        this.owner = owner;
        this.view = view;
        this.sourcePage = sourcePage;
    }
    private boolean sourceMatches() {
        return trustedDocument(sourcePage, view.getUrl());
    }
    static boolean trustedDocument(String expected, String current) {
        if (current == null) return false;
        String document = current.split("[?#]", 2)[0];
        if (expected.equals(document)) return true;
        // Public static hosting redirects only the first-party couple document to its clean URL.
        return expected.endsWith("/together/us.html")
                && expected.substring(0, expected.length() - ".html".length()).equals(document);
    }
    boolean handles(Uri link) {
        Uri page = Uri.parse(sourcePage);
        return "https".equals(link.getScheme()) && page.getEncodedAuthority().equals(link.getEncodedAuthority())
                && "/together/save-records".equals(link.getPath()) && link.getQuery() == null;
    }
    void start() {
        if (busy || !sourceMatches()) return;
        busy = true;
        view.evaluateJavascript("window.danduriExportInfo && window.danduriExportInfo()", raw -> {
            try {
                JSONObject info = new JSONObject(raw);
                String name = info.getString("name");
                int length = info.getInt("length");
                if (!name.matches("Danduri-(personal-|couple-)?[0-9]{4}-[0-9]{2}-[0-9]{2}\\.json") ||
                    length <= 0 || length > MAX_BASE64 || length % 4 != 0) throw new IllegalArgumentException();
                temp = File.createTempFile("danduri-export-", ".tmp", owner.getCacheDir());
                stage = new FileOutputStream(temp);
                collect(0, length, name);
            } catch (Exception failure) { fail(); }
        });
    }
    private void collect(int offset, int length, String name) {
        if (!busy || !sourceMatches()) { fail(); return; }
        view.evaluateJavascript("window.danduriExportChunk("+offset+")", raw -> {
            try {
                Object data = new JSONTokener(raw).nextValue();
                if (!(data instanceof String)) throw new IllegalArgumentException();
                String slice = (String)data;
                if (slice.length() != Math.min(CHUNK, length-offset)) throw new IllegalArgumentException();
                stage.write(Base64.decode(slice, Base64.NO_WRAP));
                int next = offset + slice.length();
                if (next < length) { collect(next, length, name); return; }
                stage.close(); stage = null;
                view.evaluateJavascript("window.danduriExportDone && window.danduriExportDone()",null);
                Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType("application/json").putExtra(Intent.EXTRA_TITLE, name);
                owner.startActivityForResult(save, CREATE);
            } catch (Exception failure) { fail(); }
        });
    }
    void result(int result, Intent data) {
        final File file = temp;
        final Uri dest = data == null ? null : data.getData();
        if (result != Activity.RESULT_OK || file == null || dest == null || !"content".equals(dest.getScheme())) {
            dispose(); return;
        }
        temp = null;
        new Thread(() -> {
            boolean ok = false;
            try (FileInputStream source = new FileInputStream(file); OutputStream sink = owner.getContentResolver().openOutputStream(dest,"wt")) {
                if(sink==null)throw new java.io.IOException();
                byte[] buf = new byte[32768]; int count;
                while ((count=source.read(buf)) != -1) sink.write(buf,0,count);
                sink.flush();ok=true;
            } catch (Exception ignored) {} finally { file.delete(); }
            final boolean saved=ok;
            owner.runOnUiThread(() -> { busy=false; Toast.makeText(owner,saved?"백업 파일을 저장했어요.":"파일을 저장하지 못했어요. 다시 시도해 주세요.",Toast.LENGTH_LONG).show(); });
        }).start();
    }
    private void fail() {
        if(sourceMatches())view.evaluateJavascript("window.danduriExportDone && window.danduriExportDone()",null);
        dispose();
        Toast.makeText(owner,"내보내기를 마치지 못했어요. 기존 기록은 보관함에 있어요.",Toast.LENGTH_LONG).show();
    }
    void dispose() {
        if (stage != null) {try {stage.close();} catch(Exception ignored) {} stage=null;}
        if (temp != null) {temp.delete();temp=null;}
        busy=false;
    }
}
