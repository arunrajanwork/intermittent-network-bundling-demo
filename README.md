# History-aware data bundling

A client has time to download two pages before going offline. Which two would be most useful? This lab ranks pages from a synthetic visit history, sends the selected pages as one ZIP bundle, and lets you read the downloaded cache after the server closes.

The [original Stony Brook project](https://github.com/arunrajansharma/History-aware-proactive-data-bundling-systems-for-intermittent-networks) was built by Arun Rajan, Farhaan Jalia, and Amit Gupta. It included a Node server, Python preprocessing, a comparison client, and an Android app. The portable demo keeps the ranking and two reconnect workflows. A build step ranks pages and creates the archive before the local server starts. It uses a fixed local catalog and a Python cache reader in place of the legacy Android and public-cloud setup.

Read [What to Download Before the Network Disappears](https://www.learnwitharunrajan.com/blog/what-to-download-before-the-network-disappears) for the illustrated walkthrough.

## Requirements

- Python 3.11 or newer
- Node.js 24 and pnpm 11
- Access to the package registry for the first dependency install
- Permission to open TCP connections on loopback

## Reproduce the experiment

```sh
git clone https://github.com/arunrajanwork/intermittent-network-bundling-demo.git
cd intermittent-network-bundling-demo
pnpm install --frozen-lockfile
python bundle.py build pages.zip
pnpm demo pages.zip cached.zip
python bundle.py read cached.zip train-times
python bundle.py read cached.zip cafeteria
```

The ranking picks `train-times` and `campus-map` by visit count, then recency on ties. Both transports must deliver identical ZIP bytes in every trial. The demo starts its own loopback server and stops it before the cache is inspected. The final two commands should print a hit for `train-times` and a miss for `cafeteria`.

## What the timing includes

Each trial opens a new connection. HTTP sends a GET and reads the response. WebSocket performs its handshake and receives one binary message pushed by the server. The timer starts before opening the connection and stops when the client has the complete ZIP. The five trials alternate which transport runs first. ZIP creation, submission of history, and offline reads are outside the timed interval.

This is a local comparison of two delivery workflows, with a fixed payload and no packet loss. The medians fluctuate. They do not establish a transport advantage on a mobile network. This lab does not collect real browsing history, fetch arbitrary pages, or provide an Android UI.

## Read the code in flow order

1. [fixture.json](fixture.json) contains synthetic visits and the complete local catalog.
2. [bundle.py](bundle.py) sorts the visits into page priorities and writes the ZIP. It also reads a page directly from the saved cache.
3. [server.mjs](server.mjs) serves the same in-memory bytes over both transports.
4. [demo.mjs](demo.mjs) times new connections, compares every payload against the original, and saves the last verified bundle.

The historical project was inspired by [Holman et al., IEEE SECON 2006](https://sites.cs.ucsb.edu/~almeroth/papers/140.pdf).
