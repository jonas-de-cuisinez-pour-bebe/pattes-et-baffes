#!/bin/zsh
# Tous les bancs, cinq à la fois : zsh outils/tous.sh
cd "${0:A:h}/.."; D=$(mktemp -d)
un() { n=${1:t:r}; if node $1 > $D/$n.txt 2>&1; then echo "ok   $n"; else echo "RATE $n"; grep -E 'RAT|Error' $D/$n.txt | head -4; fi }
for f in outils/test-*.mjs; do while (( $(jobs -r | wc -l) >= 5 )); do sleep 0.2; done; un $f & done; wait
