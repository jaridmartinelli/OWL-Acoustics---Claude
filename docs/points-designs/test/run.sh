#!/bin/bash
# all six versions at once, each in two halves: bash test/run.sh [width height] [dark]
cd "$(dirname "$0")/.."; o=$(mktemp -d); for w in 0 1 2 3 4 5; do for p in 0 1; do echo $w $p; done; done | xargs -P 6 -L 1 bash -c 'PART=$1 timeout 100 node test/jm.cjs $0 '"$1 $2 $3"' > '$o'/$0$1.txt 2>&1'
cat $o/*.txt | grep -c '^ok' | sed 's/$/ checks passed/'; cat $o/*.txt | grep '^FAIL\|^note\|Error'; [ -n "$KEEP" ] && cat $o/*.txt > "$KEEP"; ! grep -q 'FAIL\|Error' $o/*.txt
