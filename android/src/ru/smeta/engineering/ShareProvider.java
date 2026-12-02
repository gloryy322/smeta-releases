package ru.smeta.engineering;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;

/** Read-only access to individually shared, temporary PDFs. */
public final class ShareProvider extends ContentProvider {
    static File shareDirectory(Context context) throws IOException {
        File dir = new File(context.getCacheDir(), "shared-pdf");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Cannot create shared PDF directory");
        return dir;
    }
    static void cleanOldFiles(Context context) {
        try { File[] files=shareDirectory(context).listFiles(); long cutoff=System.currentTimeMillis()-24L*60*60*1000;
            if(files!=null)for(File f:files)if(f.isFile()&&(f.getName().matches("smeta-[0-9]+\\.pdf") || sharedPhoto(f.getName()) || f.getName().matches("[a-fA-F0-9-]{36}\\.part"))&&f.lastModified()<cutoff)f.delete();
        }catch(IOException ignored){}
    }
    private static boolean sharedPhoto(String name) {
        return name != null && name.matches("photo-[a-fA-F0-9-]{36}\\.[a-z0-9]{1,12}");
    }
    private File resolve(Uri uri) throws FileNotFoundException {
        if(!"ru.smeta.engineering.share".equals(uri.getAuthority()) || uri.getPathSegments().size()!=1)throw new FileNotFoundException();
        String name=uri.getLastPathSegment();if(name==null||(!name.matches("smeta-[0-9]+\\.pdf") && !sharedPhoto(name)))throw new FileNotFoundException();
        try{File dir=shareDirectory(getContext()).getCanonicalFile(),file=new File(dir,name).getCanonicalFile();if(!dir.equals(file.getParentFile())||!file.isFile())throw new FileNotFoundException();return file;}catch(IOException e){throw new FileNotFoundException();}
    }
    @Override public boolean onCreate(){return true;}
    @Override public String getType(Uri uri){if (camera(uri)) return "image/jpeg";
        if (sharedPhoto(uri.getLastPathSegment())) {
            String type = uri.getQueryParameter("type");
            return type != null && type.matches("image/[a-zA-Z0-9.+-]+") ? type : "image/*";
        }
        return "application/pdf";}
    private boolean camera(Uri uri){return "ru.smeta.engineering.share".equals(uri.getAuthority()) && "/camera.jpg".equals(uri.getPath());}
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
        if (camera(uri)) return ParcelFileDescriptor.open(new File(getContext().getCacheDir(),"camera.jpg"), ParcelFileDescriptor.parseMode(mode));
        if (!"r".equals(mode)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(resolve(uri),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri uri,String[] projection,String selection,String[] args,String order){
        try{File file=camera(uri)?new File(getContext().getCacheDir(),"camera.jpg"):resolve(uri);String[] cols=projection==null?new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE}:projection;MatrixCursor cursor=new MatrixCursor(cols);Object[] row=new Object[cols.length];String display=uri.getQueryParameter("name");for(int i=0;i<cols.length;i++){if(OpenableColumns.DISPLAY_NAME.equals(cols[i]))row[i]=display==null?(camera(uri)?"camera.jpg":"Смета.pdf"):display;else if(OpenableColumns.SIZE.equals(cols[i]))row[i]=file.length();}cursor.addRow(row);return cursor;}catch(FileNotFoundException ex){return null;}
    }
    @Override public Uri insert(Uri uri,ContentValues values){throw new UnsupportedOperationException();}
    @Override public int delete(Uri uri,String where,String[] args){throw new UnsupportedOperationException();}
    @Override public int update(Uri uri,ContentValues values,String where,String[] args){throw new UnsupportedOperationException();}
}
