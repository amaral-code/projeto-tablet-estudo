package app.jogo;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/** Abre o compartilhar do Android com a imagem do resultado. Quem escolhe para onde ela vai é a pessoa. */
@CapacitorPlugin(name = "Enviar")
public class EnviarPlugin extends Plugin {

    @PluginMethod
    public void imagem(PluginCall call) {
        String png = call.getString("png");
        if (png == null) {
            call.reject("sem imagem");
            return;
        }
        try {
            // Uma imagem só, sempre no mesmo lugar: a nova apaga a anterior e o aparelho pode limpar a pasta quando quiser.
            File dir = new File(getContext().getCacheDir(), "resultado");
            if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("sem pasta");
            File file = new File(dir, "terraboom.png");
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(Base64.decode(png, Base64.DEFAULT));
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".arquivos", file);
            Intent send = new Intent(Intent.ACTION_SEND)
                .setType("image/png")
                .putExtra(Intent.EXTRA_STREAM, uri)
                .putExtra(Intent.EXTRA_TEXT, call.getString("texto", ""))
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri("", uri));
            getActivity().startActivity(Intent.createChooser(send, null));
            call.resolve();
        } catch (IOException | RuntimeException e) {
            call.reject("não abriu");
        }
    }
}
