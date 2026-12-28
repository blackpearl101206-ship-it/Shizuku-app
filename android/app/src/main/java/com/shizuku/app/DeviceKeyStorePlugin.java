package com.shizuku.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Local Capacitor plugin backed by Android Keystore (AES-256-GCM) and private SharedPreferences.
 * Persists device_id and encrypted Supabase session tokens outside WebView localStorage so they
 * survive WebView cache/localStorage clears.
 */
@CapacitorPlugin(name = "DeviceKeyStore")
public class DeviceKeyStorePlugin extends Plugin {
    private static final String ANDROID_KEYSTORE = "AndroidKeyStore";
    private static final String KEY_ALIAS = "shizuku_device_master_key_v1";
    private static final String PREFS_NAME = "shizuku_device_binding_store";
    private static final String PREF_DEVICE_ID = "device_id_enc";
    private static final String PREF_BOUND_SESSION = "bound_session_enc";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int GCM_TAG_LENGTH_BITS = 128;

    private SharedPreferences getPrefs() {
        return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private SecretKey getOrCreateMasterKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance(ANDROID_KEYSTORE);
        keyStore.load(null);

        if (keyStore.containsAlias(KEY_ALIAS)) {
            KeyStore.Entry entry = keyStore.getEntry(KEY_ALIAS, null);
            if (entry instanceof KeyStore.SecretKeyEntry) {
                return ((KeyStore.SecretKeyEntry) entry).getSecretKey();
            }
        }

        KeyGenerator keyGenerator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            ANDROID_KEYSTORE
        );
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build();

        keyGenerator.init(spec);
        return keyGenerator.generateKey();
    }

    private String encrypt(String plaintext) throws Exception {
        SecretKey secretKey = getOrCreateMasterKey();
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.ENCRYPT_MODE, secretKey);
        byte[] iv = cipher.getIV();
        byte[] ciphertext = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
        return Base64.encodeToString(iv, Base64.NO_WRAP)
            + ":"
            + Base64.encodeToString(ciphertext, Base64.NO_WRAP);
    }

    private String decrypt(String encoded) throws Exception {
        if (encoded == null || encoded.isEmpty()) {
            return null;
        }
        String[] parts = encoded.split(":", 2);
        if (parts.length != 2) {
            return null;
        }
        byte[] iv = Base64.decode(parts[0], Base64.NO_WRAP);
        byte[] ciphertext = Base64.decode(parts[1], Base64.NO_WRAP);
        SecretKey secretKey = getOrCreateMasterKey();
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.DECRYPT_MODE, secretKey, new GCMParameterSpec(GCM_TAG_LENGTH_BITS, iv));
        byte[] plaintext = cipher.doFinal(ciphertext);
        return new String(plaintext, StandardCharsets.UTF_8);
    }

    @PluginMethod
    public void getOrCreateDeviceId(PluginCall call) {
        try {
            SharedPreferences prefs = getPrefs();
            String existingEnc = prefs.getString(PREF_DEVICE_ID, null);
            String deviceId = null;
            if (existingEnc != null) {
                try {
                    deviceId = decrypt(existingEnc);
                } catch (Exception ignored) {
                    deviceId = null;
                }
            }
            if (deviceId == null || deviceId.trim().isEmpty()) {
                deviceId = UUID.randomUUID().toString();
                prefs.edit().putString(PREF_DEVICE_ID, encrypt(deviceId)).apply();
            }
            JSObject result = new JSObject();
            result.put("deviceId", deviceId);
            result.put("storage", "android_keystore");
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Failed to read or create device identifier", e);
        }
    }

    @PluginMethod
    public void saveBoundSession(PluginCall call) {
        String deviceId = call.getString("deviceId", "");
        String userId = call.getString("userId", "");
        String email = call.getString("email", "");
        String accessToken = call.getString("accessToken", "");
        String refreshToken = call.getString("refreshToken", "");

        if (deviceId.isEmpty() || userId.isEmpty() || email.isEmpty() || refreshToken.isEmpty()) {
            call.reject("Missing required bound session fields");
            return;
        }

        try {
            JSObject payload = new JSObject();
            payload.put("deviceId", deviceId);
            payload.put("userId", userId);
            payload.put("email", email);
            payload.put("accessToken", accessToken);
            payload.put("refreshToken", refreshToken);

            getPrefs().edit().putString(PREF_BOUND_SESSION, encrypt(payload.toString())).apply();

            JSObject result = new JSObject();
            result.put("saved", true);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Failed to save bound session", e);
        }
    }

    @PluginMethod
    public void getBoundSession(PluginCall call) {
        try {
            String encoded = getPrefs().getString(PREF_BOUND_SESSION, null);
            String json = decrypt(encoded);
            if (json == null || json.isEmpty()) {
                JSObject empty = new JSObject();
                empty.put("hasSession", false);
                call.resolve(empty);
                return;
            }
            JSObject stored = new JSObject(json);
            stored.put("hasSession", true);
            call.resolve(stored);
        } catch (Exception ignored) {
            getPrefs().edit().remove(PREF_BOUND_SESSION).apply();
            JSObject empty = new JSObject();
            empty.put("hasSession", false);
            call.resolve(empty);
        }
    }

    @PluginMethod
    public void clearBoundSession(PluginCall call) {
        getPrefs().edit().remove(PREF_BOUND_SESSION).apply();
        JSObject result = new JSObject();
        result.put("cleared", true);
        call.resolve(result);
    }
}
