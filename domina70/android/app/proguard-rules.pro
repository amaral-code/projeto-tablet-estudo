# O jogo é uma página dentro do aplicativo. O que o Capacitor chama pelo nome vem nas regras dele;
# aqui fica só a ponte entre a página e o Android.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
# Erro com número de linha, sem revelar o nome do arquivo.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
# Custa poucos KB e tira o risco de o encolhimento quebrar a abertura num aparelho que não deu para testar aqui.
-keep class com.getcapacitor.** { *; }
-keep class app.domina80.teste.** { *; }
