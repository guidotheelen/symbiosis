#!/bin/bash
# contact sheet: sheet.sh <filmdir> <out.png> <shot...>  (one row per shot, a frame every 0.7 s)
d=$1; o=$2; shift 2; i=(); for n in "$@"; do ffmpeg -y -loglevel error -i $d/$n.mkv -vf "fps=1.4,tile=8x1:padding=4" -frames:v 1 $d/$n.png; i+=(-i $d/$n.png); done; ffmpeg -y -loglevel error "${i[@]}" -filter_complex "vstack=$#,scale=2400:-1" $o
