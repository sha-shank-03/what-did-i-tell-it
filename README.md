# What did I tell it?

See the private things you typed into ChatGPT or Claude, so you can go and
delete them. It is one web page, and your chats never leave your device.

![The result for a made-up history: 11 private things and maybe 9 more, counted by group](docs/result.png)

*A made-up example. No real person's chats are in this project.*

## Use it

1. Ask for your chat history.
   - **ChatGPT:** Settings, Data controls, Export data. The email can take up to
     7 days, and its link stops working after 24 hours.
   - **Claude:** on the web or in the desktop app, Settings, Privacy, Export
     data. The link also stops working after 24 hours.
2. Open **<https://sha-shank-03.github.io/what-did-i-tell-it/>**. The first load
   is about 20 MB, because the AI model comes with it. After that you can turn your
   wifi off and it still works.
3. Choose the ZIP you were sent.

Every private line is covered by a black bar until you tap it, so you can film
your screen. Passwords and card numbers stay masked even then. Each finding
links to its chat, where you can delete it.

Would you rather not use a website? Download [`index.html`](index.html) and open
it in a browser on a computer. It is the same page.

No history file yet? Press **Try it with a made-up one**, or paste a single
message to check it before you send it.

![Findings with some black bars lifted](docs/findings.png)

## Does it work?

Most of the time. Test messages were written and locked before the detector was
trained, and the detector was locked before it was scored on them, once.

| 330 made-up English messages | Private ones found (of 130) | Harmless ones flagged (of 200) |
|---|---|---|
| Number and address patterns only | 16 | 2 |
| Patterns and a word list ("my doctor", "my salary") | 77 | 50 |
| **This page, what it is sure about** | **75** | **3** |
| **This page, with the maybes** | **108** | **13** |

The big number on the page only counts what it is sure about. The rest is behind
a button. The "with the maybes" row is the locked run. The "sure" split was added
after it, with the cut chosen on training messages only. The rules, the file
hashes and everything that changed later are in [`docs/FREEZE.md`](docs/FREEZE.md).

### What it gets wrong

- **It has not been tried on a real person's history.** Training, test and demo
  messages were all written by AI, in separate sessions that could not see each
  other's work.
- It misses things. "My son is being tested for dyslexia", sent on its own, is
  missed. So is a debt of "6,200 across two cards", with no word for debt.
- The group is wrong about one time in four.
- **English only.** In Spanish, German, French and Hindi it found 2 of 36.
- It reads what you typed. Not photos, voice, files you added, or the answers.
- It was tested in Chrome's engine and in WebKit, the engine Safari uses, on a
  computer. It has not been run on a real phone, or in Firefox.
- The export formats were rebuilt from descriptions, not from a real export. If
  your file is refused, please open an issue with the error, never with the file.

## Is it really private?

Three things you can check yourself:

- The page carries a rule that makes the browser block every connection
  (`connect-src 'none'`, near the top of [`site/index.html`](site/index.html)).
  In a test, requests by fetch, image, websocket and worker were blocked, and
  the server saw nothing.
- Once it has loaded it works with the wifi off, because the AI model is inside
  the page.
- It saves nothing. Close the tab and the result is gone.

The only way out is a link you tap yourself, which opens that chat on
chatgpt.com or claude.ai. On the web version GitHub, which hosts the page, can see
that somebody opened it, but not the chats you check.

Deleting a chat is permanent, and it does not delete what ChatGPT saved about
you as a memory. The page lists the memories it can see. You remove those under
Settings, Personalization, Memory.

## How it works

1. It keeps only what you typed and cuts each message into sentences.
2. Fixed patterns look for passwords, card and phone numbers, keys and addresses.
3. A small language model ([all-MiniLM-L6-v2](licenses/README.md)) turns each
   sentence, and the message around it, into numbers that stand for its meaning.
   It cannot write or chat, and no AI company is called.
4. Two small classifiers, one on the meaning and one on the words, vote on
   whether it is private and which group it belongs to. They were trained on
   1,800 made-up messages in [`train`](train/).

Everything runs in the browser. A made-up history of 1,500 chats and 8,241
messages took about 2 minutes on a 4-core machine.

What counts as private is written down in
[`docs/WHAT-COUNTS.md`](docs/WHAT-COUNTS.md).

## Build and test it

```bash
npm install
```

```bash
npm run build
```

```bash
npm test
```

Score it again (the word list and the patterns are scored in the same run):

```bash
node bench/run.mjs node_modules/@clay-design-system/embeddings/model node_modules/onnxruntime-web/dist/ort.wasm.min.mjs src/weights.json test-set/messages-en.jsonl
```

Not made by OpenAI or Anthropic. [MIT License](LICENSE), and the
[licences of the parts inside](licenses/README.md).
