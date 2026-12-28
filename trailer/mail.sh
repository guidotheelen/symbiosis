#!/bin/bash
# mail.sh <master.mp4> <out.mp4> [crf]: a copy under 10 MB, the attachment limit here (960x540 = every game pixel doubled, 30 fps, level 4.2 so phones play it)
ffmpeg -y -loglevel error -i "$1" -vf "fps=30,scale=480:270:flags=neighbor,scale=960:-1:flags=neighbor" -c:v libx264 -preset veryslow -tune animation -crf "${3:-37}" -level 4.2 -refs 4 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 128k -movflags +faststart "$2"
