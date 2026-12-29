cd "$(dirname "$0")"; o=../../out/tiktok-en; mkdir -p $o
v(){ n=$1; t=$2; shift 2; in=""; f=""; k=0; for c in "$@"; do in="$in -framerate 30 -i ../../out/tiktok-q/$c/%04d.jpg -f s16le -ar 48000 -ac 2 -i ../../out/tiktok-q/$c.pcm"; f="$f[$((k*2)):v][$((k*2+1)):a]"; k=$((k+1)); done
s=$(for c in "$@"; do ls ../../out/tiktok-q/$c | wc -l; done | paste -sd+ | bc); d=$(echo "scale=3;$s/30" | bc); fo=$(echo "$d-0.5" | bc)
ffmpeg -y -loglevel error $in -f s16le -ar 48000 -ac 2 -i ../../out/tiktok-q/$t.pcm -filter_complex "${f}concat=n=$k:v=1:a=1[v][e];[$((k*2)):a]volume=0.8,atrim=0:$d[m];[e][m]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,afade=t=out:st=$fo:d=0.5[a];[v]format=yuv420p[w]" -map "[w]" -map "[a]" -c:v libx264 -preset medium -crf 19 -profile:v high -c:a aac -b:a 192k -ar 48000 -movflags +faststart -t $d $o/$n.mp4 && echo $n $d; }
v 1-five-bosses t-0 b-colosso b-geleira b-brasa b-verme b-kraken &
v 2-five-disasters t-1 d-tsunami d-meteoros d-tornado d-nevasca d-manada & wait
v 3-ride-the-kraken t-2 k-1 k-2 &
v 4-whole-war t-3 m-1 &
v 5-house-alone t-4 f-1 & wait
