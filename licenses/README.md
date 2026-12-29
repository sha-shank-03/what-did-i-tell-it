# Other people's work inside index.html

- **all-MiniLM-L6-v2**, the small language model and its vocabulary, int8
  ONNX export. Changed in one way: the rows of its word table for unused entries and
  for scripts English does not use are set to zero, to save space. Copyright the Sentence-Transformers authors (Nils Reimers,
  Iryna Gurevych) and the authors of the MiniLM model (Microsoft). Apache License
  2.0, full text in [`Apache-2.0.txt`](Apache-2.0.txt). Taken from the npm package
  `@clay-design-system/embeddings` 0.24.1.
- **ONNX Runtime Web** 1.31.1, which runs the model. Copyright (c) Microsoft
  Corporation. MIT License, same terms as [`../LICENSE`](../LICENSE).
