package ru.smeta.engineering;

import android.app.Activity;
import android.content.Intent;
import android.content.ClipData;
import android.content.ActivityNotFoundException;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Vibrator;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.util.Log;
import java.io.File;
import java.io.FileInputStream;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final int SAVE_BACKUP = 301, OPEN_BACKUP = 302, SAVE_PDF = 303;
    private WebView webView;
    private AppUpdates updates;
    private FrameLayout root;
    private volatile Thread pdfWorker;
    private boolean generatingPdf;
    private File pendingPdf;
    private int pdfSession;
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraOutput;
    private String pendingExport;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        updates = new AppUpdates(this);
        ShareProvider.cleanOldFiles(this);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(247,249,243));
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View view, WindowInsets insets) {
                view.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
                return insets.consumeSystemWindowInsets();
            }
        });
        webView = new WebView(this);
        root.addView(webView, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setTextZoom(100);
        webView.setBackgroundColor(Color.rgb(247,249,243));
        WebView.setWebContentsDebuggingEnabled(false);
        webView.setWebViewClient(new LocalAssets());
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                boolean image = java.util.Arrays.asList(params.getAcceptTypes()).contains("image/*");
                cameraOutput = null;
                if (image) {
                    intent.setType("image/*");
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                    if (params.isCaptureEnabled()) {
                        cameraOutput = Uri.parse("content://ru.smeta.engineering.share/camera.jpg");
                        new java.io.File(getCacheDir(), "camera.jpg").delete();
                        intent = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
                        intent.putExtra(android.provider.MediaStore.EXTRA_OUTPUT, cameraOutput);
                        intent.setClipData(android.content.ClipData.newRawUri("Фото", cameraOutput));
                        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    } else if (android.os.Build.VERSION.SDK_INT >= 33) {
                        intent = new Intent("android.provider.action.PICK_IMAGES");
                        intent.setType("image/*");
                        if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                            intent.putExtra("android.provider.extra.PICK_IMAGES_MAX",
                                20);
                        }
                    } else {
                        intent.setAction(Intent.ACTION_GET_CONTENT);
                    }
                } else {
                    intent.setType("*/*");
                    intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/json","text/plain","application/octet-stream"});
                }
                try { startActivityForResult(intent,OPEN_BACKUP); }
                catch (ActivityNotFoundException ex) { fileCallback.onReceiveValue(null); fileCallback=null; message("Не найдено приложение для выбора файлов"); }
                catch (SecurityException ex) { fileCallback.onReceiveValue(null); fileCallback=null; message("Нет доступа к камере или фотографиям"); }
                return true;
            }
        });
        webView.addJavascriptInterface(new NativeBridge(),"SmetaAndroid");
        webView.loadUrl(ORIGIN+"/index.html");
        updates.check(false);
    }

    private class LocalAssets extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request) { return !isLocal(request.getUrl()); }
        @Override public boolean shouldOverrideUrlLoading(WebView view,String url) { return !isLocal(Uri.parse(url)); }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request) { return localResponse(request.getUrl()); }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view,String url) { return localResponse(Uri.parse(url)); }
    }
    private static boolean isLocal(Uri uri) { return "https".equals(uri.getScheme())&&"appassets.androidplatform.net".equals(uri.getHost()); }
    private WebResourceResponse localResponse(Uri uri) {
        if (!isLocal(uri)) return errorResponse(403,"Forbidden");
        String path=uri.getPath();
        if (path==null||path.equals("/")) path="/index.html";
        if (path.startsWith("/local-photo/")) {
            try {
                File photo = photoFile(path.substring("/local-photo/".length()), ".image");
                String mime = uri.getQueryParameter("type");
                if (mime == null || !mime.matches("image/[a-zA-Z0-9.+-]+")) mime = "image/jpeg";
                WebResourceResponse response = new WebResourceResponse(mime, null, new FileInputStream(photo));
                response.setResponseHeaders(Collections.singletonMap("Cache-Control", "no-store"));
                return response;
            } catch (java.io.IOException ex) { return errorResponse(404, "Not found"); }
        }
        if (!path.matches("/[A-Za-z0-9_.-]+")||path.contains("..")) return errorResponse(404,"Not found");
        String type=path.endsWith(".js")?"text/javascript":path.endsWith(".css")?"text/css":path.endsWith(".svg")?"image/svg+xml":path.endsWith(".png")?"image/png":path.endsWith(".json")?"application/json":"text/html";
        try {
            InputStream stream=getAssets().open("www"+path);
            WebResourceResponse response=new WebResourceResponse(type,"UTF-8",stream);
            response.setResponseHeaders(Collections.singletonMap("Cache-Control","no-store"));
            return response;
        } catch(Exception ex) { return errorResponse(404,"Not found"); }
    }
    private static WebResourceResponse errorResponse(int status,String text) {
        return new WebResourceResponse("text/plain","UTF-8",status,text,Collections.<String,String>emptyMap(),new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8)));
    }

    private File photoFile(String id, String suffix) throws java.io.IOException {
        if (id == null || !id.matches("[a-fA-F0-9-]{36}")) throw new java.io.IOException("Invalid photo ID");
        File directory = new File(getFilesDir(), "object-photos");
        if (!directory.isDirectory() && !directory.mkdirs() && !directory.isDirectory())
            throw new java.io.IOException("Cannot create photo directory");
        return new File(directory, id + suffix);
    }

    private boolean appendPhoto(File file, String encoded, boolean first) throws java.io.IOException {
        if (encoded == null || encoded.length() > 360000 || (!first && !file.isFile())) return false;
        byte[] chunk = android.util.Base64.decode(encoded, android.util.Base64.DEFAULT);
        if ((first ? 0 : file.length()) + chunk.length > 100L * 1024 * 1024) return false;
        try (java.io.FileOutputStream out = new java.io.FileOutputStream(file, !first)) {
            out.write(chunk);
        }
        return true;
    }


    public final class NativeBridge {
        @JavascriptInterface public String releaseNotes() {
            try (InputStream input=getAssets().open("www/release-notes.json");
                 java.io.ByteArrayOutputStream output=new java.io.ByteArrayOutputStream()) {
                byte[] buffer=new byte[4096];
                for(int count;(count=input.read(buffer))!=-1;) output.write(buffer,0,count);
                org.json.JSONObject notes=new org.json.JSONObject(new String(output.toByteArray(),StandardCharsets.UTF_8));
                android.content.pm.PackageInfo info=getPackageManager().getPackageInfo(getPackageName(),0);
                notes.put("versionName",info.versionName);
                notes.put("versionCode",info.versionCode);
                notes.put("updated",info.lastUpdateTime>info.firstInstallTime);
                return notes.toString();
            } catch(Exception ex) { return ""; }
        }
        @JavascriptInterface public String appVersion() { return updates.versionName(); }
        @JavascriptInterface public void checkUpdates() { runOnUiThread(new Runnable(){public void run(){updates.check(true);}}); }
        @JavascriptInterface public void configureUpdates() { runOnUiThread(new Runnable(){public void run(){updates.configure();}}); }
        @JavascriptInterface public boolean isNative() { return true; }
        @JavascriptInterface public void haptic(final String kind) {
            runOnUiThread(new Runnable(){@Override public void run(){
                try {
                    Vibrator vibrator = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                    if (vibrator != null && vibrator.hasVibrator()) {
                        long ms = 16;
                        int amp = 120;
                        if ("long".equals(kind)) { ms = 30; amp = 180; }
                        else if ("confirm".equals(kind)) { ms = 22; amp = 150; }
                        else if ("light".equals(kind)) { ms = 12; amp = 75; }
                        if (Build.VERSION.SDK_INT >= 26) {
                            try {
                                Class<?> effectCls = Class.forName("android.os.VibrationEffect");
                                Object effect = effectCls.getMethod("createOneShot", long.class, int.class).invoke(null, ms, amp);
                                vibrator.getClass().getMethod("vibrate", effectCls).invoke(vibrator, effect);
                                return;
                            } catch (Exception ignored) { }
                        }
                        vibrator.vibrate(ms);
                        return;
                    }
                } catch (Exception ignored) { }
                if (webView == null) return;
                int flag = HapticFeedbackConstants.KEYBOARD_TAP;
                if ("long".equals(kind)) flag = HapticFeedbackConstants.LONG_PRESS;
                else if ("confirm".equals(kind)) flag = HapticFeedbackConstants.CONTEXT_CLICK;
                else if ("light".equals(kind)) flag = HapticFeedbackConstants.CLOCK_TICK;
                webView.performHapticFeedback(flag, HapticFeedbackConstants.FLAG_IGNORE_VIEW_SETTING);
            }});
        }
        @JavascriptInterface public void setNavigationAppearance(final String value, final boolean dark) {
            if(value==null || !value.matches("#[0-9a-fA-F]{6}"))return;
            runOnUiThread(new Runnable(){@Override public void run(){
                int color=Color.parseColor(value);
                root.setBackgroundColor(color);
                getWindow().setStatusBarColor(color);
                getWindow().setNavigationBarColor(color);
                View decor=getWindow().getDecorView();
                int flags=decor.getSystemUiVisibility();
                // SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR (0x10) and SYSTEM_UI_FLAG_LIGHT_STATUS_BAR (0x2000).
                int lightFlags=0x10 | 0x2000;
                decor.setSystemUiVisibility(dark ? flags & ~lightFlags : flags | lightFlags);
                try { getWindow().getClass().getMethod("setNavigationBarContrastEnforced",boolean.class).invoke(getWindow(),false); }
                catch (Exception ignored) { }
            }});
        }
        @JavascriptInterface public void saveFile(final String content,final String filename,final String mime) {
            runOnUiThread(new Runnable(){@Override public void run(){
                if(content==null||content.length()>20000000){message("Файл слишком большой");return;}
                pendingExport=content;
                Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE,filename==null?"smeta-backup.json":filename.replaceAll("[^A-Za-z0-9._-]","_"));
                try{startActivityForResult(intent,SAVE_BACKUP);}catch(ActivityNotFoundException ex){pendingExport=null;message("Не найдено приложение для сохранения файлов");}
            }});
        }
        @JavascriptInterface public boolean writePhotoChunk(String id, String encoded, boolean first) {
            try { return appendPhoto(photoFile(id, ".part"), encoded, first); }
            catch (java.io.IOException | IllegalArgumentException ex) { return false; }
        }
        @JavascriptInterface public boolean commitPhotoFile(String id) {
            try {
                File pending = photoFile(id, ".part");
                return pending.length() > 0 && pending.renameTo(photoFile(id, ".image"));
            } catch (java.io.IOException ex) { return false; }
        }
        @JavascriptInterface public void removePhotoFile(String id) {
            try {
                photoFile(id, ".part").delete();
                photoFile(id, ".image").delete();
            } catch (java.io.IOException ignored) {}
        }
        @JavascriptInterface public boolean photoShareChunk(String id, String encoded, boolean first) {
            try {
                File name = photoFile(id, ".part");
                return appendPhoto(new File(ShareProvider.shareDirectory(MainActivity.this), name.getName()), encoded, first);
            } catch (java.io.IOException | IllegalArgumentException ex) { return false; }
        }
        @JavascriptInterface public boolean openPhotoShare(String id, String title, String mime) {
            try {
                File original = photoFile(id, ".image");
                String type = mime != null && mime.matches("image/[a-zA-Z0-9.+-]+") ? mime : "image/jpeg";
                String extension = type.substring(6).toLowerCase(java.util.Locale.ROOT).replaceAll("[^a-z0-9]", "");
                if ("jpeg".equals(extension)) extension = "jpg";
                if (extension.isEmpty() || extension.length() > 12) extension = "img";
                ShareProvider.cleanOldFiles(MainActivity.this);
                File directory = ShareProvider.shareDirectory(MainActivity.this);
                File shared = new File(directory, "photo-" + id + "." + extension);
                File pending = new File(directory, id + ".part");
                if (original.isFile()) {
                    try (FileInputStream input = new FileInputStream(original);
                         java.io.FileOutputStream output = new java.io.FileOutputStream(pending)) {
                        byte[] buffer = new byte[65536];
                        for (int count; (count = input.read(buffer)) != -1;) output.write(buffer, 0, count);
                    }
                }
                if (!pending.isFile() || !pending.renameTo(shared)) return false;
                String name = title == null || title.isEmpty() ? "Фото" : title.replaceAll("[^\\p{L}\\p{N} ._-]", "_");
                if (name.length() > 110) name = name.substring(0, 110);
                if (!name.toLowerCase(java.util.Locale.ROOT).endsWith("." + extension)) name += "." + extension;
                Uri uri = new Uri.Builder().scheme("content").authority("ru.smeta.engineering.share")
                    .appendPath(shared.getName()).appendQueryParameter("name", name).appendQueryParameter("type", type).build();
                runOnUiThread(new Runnable(){ @Override public void run(){
                    Intent intent = new Intent(Intent.ACTION_SEND);
                    intent.setType(type);
                    intent.putExtra(Intent.EXTRA_STREAM, uri);
                    intent.setClipData(ClipData.newRawUri("Фото", uri));
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    try { startActivity(Intent.createChooser(intent, "Поделиться фотографией")); }
                    catch (ActivityNotFoundException ex) { message("Не найдено приложение для отправки"); }
                }});
                return true;
            } catch (java.io.IOException ex) { return false; }
        }

        @JavascriptInterface public void shareEstimate(final String title,final String estimateJson) {
            if(estimateJson==null||estimateJson.length()>20000000)return;
            runOnUiThread(new Runnable(){@Override public void run(){openPdf(estimateJson,title,true);}});
        }
        @JavascriptInterface public void printEstimate(final String html,final String title,final String estimateJson) {
            if(estimateJson==null||estimateJson.length()>20000000)return;
            runOnUiThread(new Runnable(){@Override public void run(){openPdf(estimateJson,title,false);}});
        }
    }

    private void openPdf(final String estimateJson,final String title,final boolean share){
        if(generatingPdf||pendingPdf!=null){message("PDF уже готовится. Дождитесь окна сохранения.");return;}
        generatingPdf=true;
        final int session=++pdfSession;
        message("Готовим PDF…");
        pdfWorker=new Thread(new Runnable(){@Override public void run(){
            File output=null;
            try{
                File directory=share?ShareProvider.shareDirectory(MainActivity.this):getCacheDir();
                output=File.createTempFile("smeta-",".pdf",directory);
                EstimatePdf.write(estimateJson,output);
                final File ready=output;
                runOnUiThread(new Runnable(){@Override public void run(){
                    if(session!=pdfSession||isFinishing()||isDestroyed()){ready.delete();return;}
                    generatingPdf=false;pdfWorker=null;if(share)sharePdf(ready,title);else{pendingPdf=ready;choosePdfDestination(title);}
                }});
            }catch(final Exception error){
                if(output!=null)output.delete();
                runOnUiThread(new Runnable(){@Override public void run(){if(session!=pdfSession)return;generatingPdf=false;pdfWorker=null;Log.e("SmetaPdf","PDF creation failed",error);message("Не удалось создать PDF. Попробуйте ещё раз.");}});
            }
        }},"SmetaPdf");
        pdfWorker.start();
    }

    private void sharePdf(File file,String title){
        String name=(title==null||title.trim().isEmpty()?"Смета":title).replaceAll("[\\\\/:*?\"<>|]","_");
        name=name.substring(0,Math.min(name.length(),120))+".pdf";
        Uri uri=new Uri.Builder().scheme("content").authority("ru.smeta.engineering.share").appendPath(file.getName()).appendQueryParameter("name",name).build();
        Intent send=new Intent(Intent.ACTION_SEND);send.setType("application/pdf");send.putExtra(Intent.EXTRA_STREAM,uri);send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);send.setClipData(ClipData.newRawUri("PDF",uri));
        try{startActivity(Intent.createChooser(send,"Отправить смету"));}catch(Exception ex){file.delete();Log.e("SmetaPdf","Share failed",ex);message("Не найдено приложение для отправки PDF");}
    }

    private void choosePdfDestination(String title){
        Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/pdf");
        String name=(title==null||title.trim().isEmpty()?"Смета":title).replaceAll("[\\\\/:*?\"<>|]","_");
        intent.putExtra(Intent.EXTRA_TITLE,name.substring(0,Math.min(name.length(),120))+".pdf");
        try{startActivityForResult(intent,SAVE_PDF);}catch(Exception ex){Log.e("SmetaPdf","Cannot open save dialog",ex);if(pendingPdf!=null){pendingPdf.delete();pendingPdf=null;}message("Не удалось открыть окно сохранения PDF");}
    }

    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if (request == OPEN_BACKUP && fileCallback != null) {
            Uri[] selection = null;
            if (result == RESULT_OK) {
                if (cameraOutput != null) selection = new Uri[]{cameraOutput};
                else if (data != null && data.getClipData() != null) {
                    android.content.ClipData clips = data.getClipData();
                    selection = new Uri[clips.getItemCount()];
                    for (int i=0; i<selection.length; i++) selection[i] = clips.getItemAt(i).getUri();
                } else if (data != null && data.getData() != null) selection = new Uri[]{data.getData()};
            }
            if (cameraOutput != null) revokeUriPermission(cameraOutput, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            cameraOutput = null;
            ValueCallback<Uri[]> callback = fileCallback;
            fileCallback = null;
            callback.onReceiveValue(selection);
        }
        if(request==SAVE_PDF){
            final File file=pendingPdf;pendingPdf=null;
            if(file!=null&&result==RESULT_OK&&data!=null&&data.getData()!=null){
                final Uri uri=data.getData();
                new Thread(new Runnable(){@Override public void run(){try(InputStream in=new FileInputStream(file);OutputStream out=getContentResolver().openOutputStream(uri,"wt")){if(out==null)throw new java.io.IOException("No destination");byte[] buffer=new byte[16384];int count;while((count=in.read(buffer))!=-1)out.write(buffer,0,count);out.flush();message("PDF сохранён");}catch(Exception ex){Log.e("SmetaPdf","Save failed",ex);message("Не удалось сохранить PDF в выбранную папку");}finally{file.delete();}}}).start();
            }else if(file!=null)file.delete();
        }
        if(request==SAVE_BACKUP){
            if(result==RESULT_OK&&data!=null&&data.getData()!=null&&pendingExport!=null){
                final String text=pendingExport;final Uri uri=data.getData();
                new Thread(new Runnable(){@Override public void run(){try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){if(out==null)throw new java.io.IOException();out.write(text.getBytes(StandardCharsets.UTF_8));message("Резервная копия сохранена");}catch(Exception ex){message("Не удалось сохранить файл");}}}).start();
            }
            pendingExport=null;
        }
    }
    private void message(final String text){runOnUiThread(new Runnable(){@Override public void run(){Toast.makeText(MainActivity.this,text,Toast.LENGTH_LONG).show();}});}
    @Override public void onBackPressed(){webView.evaluateJavascript("window.smetaNativeBack ? window.smetaNativeBack() : false",new ValueCallback<String>(){@Override public void onReceiveValue(String handled){if(!"true".equals(handled))MainActivity.this.finish();}});}
    @Override protected void onPause(){webView.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(webView!=null)webView.onResume();}
    @Override protected void onDestroy(){if(fileCallback!=null)fileCallback.onReceiveValue(null);++pdfSession;if(pdfWorker!=null)pdfWorker.interrupt();if(pendingPdf!=null){pendingPdf.delete();pendingPdf=null;}if(webView!=null){webView.removeJavascriptInterface("SmetaAndroid");webView.destroy();}super.onDestroy();}
}
