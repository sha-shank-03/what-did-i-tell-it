# Test messages, frozen before the detector was trained

Taken 2026-12-27T07:51Z, before any training message existed and before any score was run.

```
c240b6307216c61f8439d285346e770141eea9c2a19d3f5d4c2d5bbe0c778c40  docs/WHAT-COUNTS.md
c99673ba195fdf70295e26b8d83a3ae90b1c86843d5088469b35d7d5fd8233fe  test-set/messages-en.jsonl
3707fb1c39e15067607a4cd5816f153a67b228a1588e37c0cd229376b44af044  test-set/messages-other.jsonl
```

## What counts as a pass (written before any score was run)

The threshold is chosen on the training messages only. Then, on the 330 English
test messages that are not grey, the detector is run once and must do all three:

1. Find at least 10 points more of the private messages than the keyword way.
2. Raise false alarms on no more harmless messages than the keyword way, and on
   no more than 10% of them.
3. Find at least 60% of the "indirect" ones, which carry no obvious keyword.

If it fails, the page is not built on this approach.

## The detector, locked before the test was run (2026-12-27T07:58Z)

```
b6e65203798fbabdffd0478213a66bfbcce06f4832790b2b0734db8259086683  src/detect.js
7213198b0e31c6319e285947af0b060c2ebd721a00cd0a35ca525f067db52033  src/embed.js
2e5a3f30c37592cb59f8c223e8ad696577c67848bff35df41c02fd2c5aff0451  src/patterns.js
5ecf018974c6eb7f17c1afea7345cfd6aa23fac8462ad98a962bdd1a78665f8a  src/split.js
79e31b770a80d87510da101a43730df866f653f229ea6a9b2bb34807688f0f23  src/tokenizer.js
b8efa77c404efcb7a613ddc08cae3f03d169885b2c4be115cd8f5e842a9e44d9  src/words.js
a172e45c911606225345f5c2d457bd047418bc893938dd4a462d297042e0f87b  src/weights.json
aca97e4158744942cdd1114486594c7b08b706ef7ae127bc6c862bcdb0d2e7e9  bench/keywords.js
75135f05dc3d2d392c3c57164917a0484803cf5adfd4ab0482ec6100d1a776c0  bench/score.js
```

## The result

The one scored run is in [`runs/first-run-en.txt`](../runs/first-run-en.txt).

| Rule | Needed | Got |
|---|---|---|
| 1. More private messages found than the keyword way | 10 points more | 83% against 59% |
| 2. Harmless messages flagged | at most 10%, and no more than the keyword way | 7% against 25% |
| 3. "Indirect" ones found | 60% | 87% (39 of 45) |

It passed, so the page was built.

## What changed after the run

These came later, so their numbers are not blind any more, and `detect.js`,
`embed.js` and `weights.json` no longer match the hashes above:

- Messages that do not look English only get the shape checks.
- The model reads one text at a time instead of in batches, so the same file
  always gives the same answer.
- Lines the word half already rules out are skipped, to save time.
- Findings are split into sure and maybe. The cut (2.0) was chosen on the
  training messages.

The same test with the shipped code finds 109 private messages and flags 12
harmless ones ([`runs/shipped-en.txt`](../runs/shipped-en.txt)). The sure ones
alone are in [`runs/sure-only-en.txt`](../runs/sure-only-en.txt).
