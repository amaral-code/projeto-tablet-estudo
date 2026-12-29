cd "$(dirname "$0")"; q=../../out/tiktok-q; o=../../out/tiktok-en; mkdir -p $o
# a tela de resultado do jogo entra no fim: segura o último quadro limpo
[ "$1" = base ] && for i in $(seq 126 167); do cp ../../out/tiktok-q/m-2/0125.jpg ../../out/tiktok-q/m-2/0$i.jpg; done
in=""; f=""; k=0; for c in z-01 z-02 z-03 z-04 z-05 z-06 z-07 z-08 z-09 z-10 z-11 z-12 z-13 m-2; do in="$in -framerate 30 -i $q/$c/%04d.jpg -f s16le -ar 48000 -ac 2 -i $q/$c.pcm"; f="$f[$((k*2)):v][$((k*2+1)):a]"; k=$((k+1)); done
[ "$1" = base ] && exec ffmpeg -y -loglevel error $in -f s16le -ar 48000 -ac 2 -i $q/t-9.pcm -filter_complex "${f}concat=n=$k:v=1:a=1[v][e];[$((k*2)):a]volume=0.85,atrim=0:30[m];[e][m]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,afade=t=out:st=29.3:d=0.7[a]" -map "[v]" -map "[a]" -c:v libx264 -preset ultrafast -crf 8 -c:a pcm_s16le -ar 48000 -t 30 $q/base.mov
exec ffmpeg -y -loglevel error -i $q/base.mov -framerate 30 -i $q/letras-$1/%04d.png -filter_complex "[0:v][1:v]overlay=format=auto,format=yuv420p[w]" -map "[w]" -map 0:a -c:v libx264 -preset medium -crf 20 -profile:v high -c:a aac -b:a 192k -movflags +faststart -t 30 $o/terraboom-30s-$1.mp4
