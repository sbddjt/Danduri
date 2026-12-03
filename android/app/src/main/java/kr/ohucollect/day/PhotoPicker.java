package kr.ohucollect.day;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Build;
import android.os.ext.SdkExtensions;
import android.provider.MediaStore;

final class PhotoPicker {
    private PhotoPicker() {}

    static boolean open(Activity owner, int requestCode, int maxPhotos) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                || (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    && SdkExtensions.getExtensionVersion(Build.VERSION_CODES.R) >= 2)) {
            Intent gallery = new Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*");
            if (maxPhotos > 1) {
                gallery.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX,
                        Math.min(maxPhotos, MediaStore.getPickImagesMaxLimit()));
            }
            try {
                owner.startActivityForResult(gallery, requestCode);
                return true;
            } catch (ActivityNotFoundException unavailable) {
                // Some Android builds don't ship a photo picker.
            }
        }
        return openDocument(owner, requestCode, "image/*", maxPhotos > 1);
    }

    static boolean openDocument(Activity owner, int requestCode, String type, boolean multiple) {
        Intent documents = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(type)
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, multiple);
        try {
            owner.startActivityForResult(documents, requestCode);
            return true;
        } catch (ActivityNotFoundException unavailable) {
            return false;
        }
    }
}
