package ru.smeta.engineering;

import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.DialogInterface;
import android.view.View;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.widget.EditText;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;

final class AppUpdates {
    private static final String DEFAULT_REPOSITORY = "gloryy322/smeta-releases";
    private final MainActivity activity;
    private final SharedPreferences preferences;
    private boolean checking;

    AppUpdates(MainActivity activity) {
        this.activity = activity;
        preferences = activity.getSharedPreferences("app-updates", 0);
    }

    private PackageInfo installed() {
        try {
            return activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
        } catch (PackageManager.NameNotFoundException error) {
            throw new IllegalStateException(error);
        }
    }

    String versionName() {
        return installed().versionName;
    }

    void configure() {
        EditText input = new EditText(activity);
        input.setSingleLine(true);
        input.setHint("владелец/репозиторий");
        input.setText(preferences.getString("repository", DEFAULT_REPOSITORY));
        AlertDialog dialog = new AlertDialog.Builder(activity)
            .setTitle("Канал обновлений")
            .setMessage("Укажи публичный репозиторий GitHub с релизами «Сметы». Пустое поле отключает проверку.")
            .setView(input)
            .setNegativeButton("Отмена", null)
            .setPositiveButton("Сохранить", null)
            .create();
        dialog.setOnShowListener(new DialogInterface.OnShowListener() { public void onShow(DialogInterface ignored) {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(new View.OnClickListener() { public void onClick(View view) {
            String repository = input.getText().toString().trim()
                .replaceFirst("^https://github\\.com/", "").replaceFirst("/$", "");
            if (!repository.isEmpty() && !repository.matches("[A-Za-z0-9-]+/[A-Za-z0-9][A-Za-z0-9_.-]*")) {
                input.setError("Укажи адрес GitHub в формате владелец/репозиторий");
                return;
            }
            preferences.edit().putString("repository", repository).apply();
            dialog.dismiss();
            if (!repository.isEmpty()) check(true);
            }});
        }});
        dialog.show();
    }

    void check(boolean manual) {
        String repository = preferences.getString("repository", DEFAULT_REPOSITORY);
        if (repository.isEmpty()) {
            if (manual) configure();
            return;
        }
        if (checking) {
            if (manual) message("Уже проверяем обновления");
            return;
        }
        checking = true;
        new Thread(new Runnable() { public void run() {
            try {
                String base = "https://github.com/" + repository + "/releases/";
                JSONObject release = readRelease(base + "latest/download/update.json");
                int versionCode = release.getInt("versionCode");
                String version = release.getString("versionName");
                if (!activity.getPackageName().equals(release.getString("packageName"))
                    || versionCode <= 0 || !version.matches("[0-9]+\\.[0-9]+\\.[0-9]+")) {
                    throw new IOException("Invalid update metadata");
                }
                String notes = release.optString("notes").trim();
                if (notes.length() > 1500) notes = notes.substring(0, 1500) + "…";
                String description = notes;
                Uri apk = Uri.parse(base + "download/v" + version + "/Smeta-" + version + ".apk");
                activity.runOnUiThread(new Runnable() { public void run() {
                    checking = false;
                    if (!canShow(repository)) return;
                    if (versionCode <= installed().versionCode) {
                        if (manual) message("Установлена актуальная версия");
                        return;
                    }
                    new AlertDialog.Builder(activity)
                        .setTitle("Доступна «Смета» " + version)
                        .setMessage(description.isEmpty() ? "Скачай APK и открой его для обновления." : description)
                        .setNegativeButton("Позже", null)
                        .setPositiveButton("Скачать APK", new DialogInterface.OnClickListener() { public void onClick(DialogInterface dialog, int which) {
                            try {
                                activity.startActivity(new Intent(Intent.ACTION_VIEW, apk));
                            } catch (ActivityNotFoundException error) {
                                message("Не найден браузер для скачивания APK");
                            }
                        }})
                        .show();
                }});
            } catch (Exception error) {
                activity.runOnUiThread(new Runnable() { public void run() {
                    checking = false;
                    if (manual && canShow(repository)) message("Не удалось проверить обновления. Проверь интернет и канал GitHub Releases.");
                }});
            }
        }}, "smeta-update-check").start();
    }

    private boolean canShow(String repository) {
        return !activity.isFinishing() && !activity.isDestroyed()
            && repository.equals(preferences.getString("repository", DEFAULT_REPOSITORY));
    }

    private void message(String text) {
        Toast.makeText(activity, text, Toast.LENGTH_LONG).show();
    }

    private static JSONObject readRelease(String address) throws Exception {
        HttpsURLConnection connection = (HttpsURLConnection) new URL(address).openConnection();
        connection.setConnectTimeout(8000);
        connection.setReadTimeout(8000);
        connection.setRequestProperty("User-Agent", "Smeta-Android");
        try (InputStream input = connection.getInputStream();
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            for (int read; (read = input.read(buffer)) != -1;) {
                if (output.size() + read > 32768) throw new IOException("Update metadata too large");
                output.write(buffer, 0, read);
            }
            return new JSONObject(output.toString("UTF-8"));
        } finally {
            connection.disconnect();
        }
    }
}
