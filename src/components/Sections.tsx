import { useMemo, useState } from "react";
import { kinds, names, paint, paintKind, stats, type Routes } from "@/lib/morph";
import { Command, CopyIcon, useCopy } from "./Copy";
import type { Pair } from "./Converter";

const REPO = "https://github.com/hariharen9/morph";

export function Nav() {
  return (
    <header className="nav">
      <a className="nav-logo" href="#top" aria-label="morph, back to top">
        <svg width="26" height="20" viewBox="0 0 26 20" fill="none" aria-hidden>
          <path
            d="M3 17V4l10 8 10-8v13"
            stroke="currentColor"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        morph
      </a>
      <nav aria-label="Main">
        <a href="#formats">Formats</a>
        <a href="#apps">Apps</a>
        <a href="#install">Install</a>
        <a href={REPO}>GitHub</a>
      </nav>
    </header>
  );
}

/* ── everyday jobs ── */

const JOBS: { want: string; type: string; to?: string }[] = [
  { want: "Word document to PDF", type: "morph report.docx pdf", to: "pdf" },
  { want: "Every iPhone photo in a folder to JPG", type: "morph *.heic jpg", to: "jpg" },
  {
    want: "YouTube video to MP4",
    type: "morph https://youtu.be/aqz-KE-bpKQ mp4",
    to: "mp4",
  },
  {
    want: "Or only its sound",
    type: "morph https://youtu.be/aqz-KE-bpKQ mp3",
    to: "mp3",
  },
  { want: "Subtitles for a video that has none", type: "morph talk.mp4 srt", to: "srt" },
  { want: "Tables in a PDF to Excel", type: "morph q3.pdf xlsx", to: "xlsx" },
  { want: "Just the sound of a video", type: "morph talk.mp4 mp3", to: "mp3" },
  { want: "Screen recording to GIF", type: "morph clip.mov gif --width 640", to: "gif" },
  { want: "Scanned page to an editable document", type: "morph scan.jpg docx", to: "docx" },
  { want: "Web page to Markdown", type: "morph https://example.com md", to: "md" },
  { want: "Undo that", type: "morph undo" },
];

export function Jobs() {
  const { copied, copy } = useCopy();
  return (
    <section className="jobs wrap" id="examples">
      <h2>Name the file, then the format.</h2>
      <p className="lead">
        That is the whole syntax. Options can go anywhere, and a typo gets a suggestion, not a
        guess.
      </p>
      <ul>
        {JOBS.map((job) => {
          const colour = job.to ? paint(job.to) : { base: "#0e1116", ink: "#ffffff" };
          const mark = job.to ?? "undo";
          const at = job.type.lastIndexOf(` ${mark}`) + 1;
          return (
            <li key={job.type}>
              <button
                type="button"
                onClick={() => copy(job.type)}
                aria-label={`${job.want}. Copy ${job.type}`}
              >
                <span className="job-want">{job.want}</span>
                <code>
                  {job.type.slice(0, at)}
                  <mark style={{ background: colour.base, color: colour.ink }}>{mark}</mark>
                  {job.type.slice(at + mark.length)}
                </code>
                <span className="job-copy">
                  <CopyIcon done={copied === job.type} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="sr-only" aria-live="polite">
        {copied ? `Copied ${copied}` : ""}
      </p>
    </section>
  );
}

/* ── many into one ── */

const PARTS = [
  { file: "cover.png", id: "image" },
  { file: "report.docx", id: "document" },
  { file: "orders.csv", id: "data" },
];
const RESULTS: [string, string][] = [
  ["pdf", "One document, in the order you list the files"],
  ["xlsx", "One workbook with a sheet per file"],
  ["sqlite", "One database with a table per file"],
  ["pptx", "One slideshow, a picture per slide"],
  ["mp4", "One video from a set of pictures"],
  ["zip", "One archive of anything"],
];

export function Combine() {
  return (
    <section className="combine">
      <div className="wrap">
        <h2>Many files in, one file out.</h2>
        <p className="lead">
          End with a file name and morph combines everything before it, whatever the formats are.
        </p>
      </div>
      <div
        className="flow"
        role="img"
        aria-label="cover.png, report.docx and orders.csv flow together into all.pdf"
      >
        <div className="flow-in">
          {PARTS.map((p) => (
            <span
              key={p.id}
              style={{ background: paintKind(p.id).base, color: paintKind(p.id).ink }}
            >
              {p.file}
            </span>
          ))}
        </div>
        <svg viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden>
          {PARTS.map((p, i) => {
            const top = i * 100;
            const end = 75 + i * 50;
            return (
              <path
                key={p.id}
                fill={paintKind(p.id).base}
                d={`M0 ${top}C55 ${top} 45 ${end} 100 ${end}V${end + 50}C45 ${end + 50} 55 ${top + 100} 0 ${top + 100}Z`}
              />
            );
          })}
        </svg>
        <div className="flow-out">all.pdf</div>
      </div>
      <div className="wrap combine-more">
        <Command>morph cover.png report.docx orders.csv all.pdf</Command>
        <dl>
          {RESULTS.map(([format, text]) => (
            <div key={format}>
              <dt>{format}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ── every format ── */

export function Formats({
  routes,
  onOpen,
}: {
  routes: Routes | null;
  onOpen: (pair: Pair) => void;
}) {
  const [from, setFrom] = useState<string | null>(null);
  const reach = useMemo(() => (from && routes ? routes.routes[from] : undefined), [from, routes]);
  const count = reach ? Object.keys(reach).filter((f) => f !== from).length : 0;

  return (
    <section className="formats" id="formats">
      <div className="wrap formats-head">
        <h2>
          {from ? `${from} can become ${count} formats.` : `${stats.formats} formats. Pick yours.`}
        </h2>
        <p className="lead" aria-live="polite">
          {from
            ? "Pick one that is still lit to see the command."
            : "Pick the format you have, and everything it can become stays lit."}{" "}
          {from && (
            <button type="button" className="link" onClick={() => setFrom(null)}>
              Start over
            </button>
          )}
        </p>
      </div>
      <div className="bands">
        {kinds.map((kind) => {
          const colour = paintKind(kind.id);
          return (
            <div
              key={kind.id}
              className="band"
              style={{ background: colour.base, color: colour.ink }}
            >
              <h3>{kind.title}</h3>
              <div className="band-formats">
                {kind.formats.map((f) => {
                  const source = !routes || f in routes.routes;
                  const lit = !from || f === from || (!!reach && f in reach);
                  return (
                    <button
                      key={f}
                      type="button"
                      title={names[f]}
                      aria-pressed={f === from}
                      disabled={from ? !lit : !source}
                      onClick={() => {
                        if (!from) setFrom(f);
                        else if (f === from) setFrom(null);
                        else onOpen({ from, to: f });
                      }}
                    >
                      {f}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ── what happens when it goes wrong ── */

const HONEST: { title: string; text: string; lines: [string, string][] }[] = [
  {
    title: "The video has no subtitles",
    text: "If one way does not work, morph tries the next and tells you. Here it listened to the speech instead.",
    lines: [
      ["in", "morph talk.mp4 srt"],
      ["ok", "✓ talk.srt  126 B · 15.6s · via Whisper"],
      ["", "  ! Transcribed automatically (language: en); check names and numbers."],
    ],
  },
  {
    title: "The picture has no text",
    text: "You get a reason, not an empty file that looks like a success.",
    lines: [
      ["in", "morph sky.jpg txt"],
      ["bad", "✗ Could not convert sky.jpg to txt."],
      ["", "  No readable text was found in this picture."],
    ],
  },
  {
    title: "You overwrote something",
    text: "morph keeps the old file. One command brings it back.",
    lines: [
      ["in", "morph report.docx report.md"],
      ["ok", "✓ report.md  308 B · 0.2s · via Pandoc"],
      ["", "  Replaced the existing file. morph undo brings it back."],
      ["in", "morph undo"],
      ["ok", "✓ Undid the last single operation: 1 overwritten file(s) restored"],
    ],
  },
];

export function Honest() {
  return (
    <section className="honest wrap" id="reliable">
      <h2>When something goes wrong, it says so.</h2>
      <div className="honest-list">
        {HONEST.map((h) => (
          <article key={h.title}>
            <div>
              <h3>{h.title}</h3>
              <p>{h.text}</p>
            </div>
            <pre tabIndex={0} aria-label={`Terminal: ${h.title}`}>
              {h.lines.map(([kind, line], i) => (
                <span key={i} className={kind ? `line-${kind}` : undefined}>
                  {line + "\n"}
                </span>
              ))}
            </pre>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ── apps ── */

export function Apps() {
  return (
    <section className="apps" id="apps">
      <div className="wrap">
        <h2>Don’t like typing? Don’t.</h2>
        <p className="lead">
          Both apps come with morph. Give them files, folders or web addresses, and they suggest
          what to do.
        </p>
      </div>
      <div className="apps-shots">
        <figure className="shot-window">
          <img
            src="/shots/window.webp"
            width={1504}
            height={992}
            loading="lazy"
            alt="The desktop window with two files chosen, about to be combined into all.pdf"
          />
          <figcaption>
            <code>morph gui</code> opens a window. Drop files onto it.
          </figcaption>
        </figure>
        <figure className="shot-terminal">
          <img
            src="/shots/terminal.webp"
            width={1800}
            height={1063}
            loading="lazy"
            alt="The terminal app with report.docx chosen and a list of formats it can become"
          />
          <figcaption>
            <code>morph</code> on its own opens the terminal app. It works from the keyboard.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

/* ── install ── */

type Way = {
  name: string;
  steps: { label?: string; commands: string[] }[];
  note: React.ReactNode;
};
const DOWNLOAD = `${REPO}/releases/latest/download`;
const EXTRAS = "With speech recognition, Blender and a browser for dynamic pages";

const BLENDER = "Blender itself needs Python 3.11 or 3.13; other versions install the rest.";

const WAYS: Way[] = [
  {
    name: "uv",
    steps: [
      { commands: ["uv tool install morphconv"] },
      { label: EXTRAS, commands: ['uv tool install "morphconv[all]"'] },
    ],
    note: `For Windows, macOS and Linux. uv brings its own Python. ${BLENDER}`,
  },
  {
    name: "pipx",
    steps: [
      { commands: ["pipx install morphconv"] },
      { label: EXTRAS, commands: ['pipx install "morphconv[all]"'] },
    ],
    note: `For any system with Python 3.10 or newer. ${BLENDER}`,
  },
  {
    name: "pip",
    steps: [
      { commands: ["pip install morphconv"] },
      { label: EXTRAS, commands: ['pip install "morphconv[all]"'] },
    ],
    note: `For any system with Python 3.10 or newer. ${BLENDER}`,
  },
  {
    name: "Homebrew",
    steps: [{ commands: ["brew tap hariharen9/homebrew-tap", "brew install morph"] }],
    note: "For Linux and Macs with Apple silicon. No Python needed. On an Intel Mac, use uv.",
  },
  {
    name: "Scoop",
    steps: [
      {
        commands: [
          "scoop bucket add morph https://github.com/hariharen9/scoop-bucket",
          "scoop install morph",
        ],
      },
    ],
    note: (
      <>
        For Windows. No Python needed. You can also{" "}
        <a href={`${DOWNLOAD}/morph.exe`}>download morph.exe</a> yourself (263 MB).
      </>
    ),
  },
];

export function Install() {
  const [chosen, setChosen] = useState(WAYS[0]);
  return (
    <section className="install" id="install">
      <div className="wrap install-grid">
        <div>
          <h2>Install morph {stats.version}</h2>
          <p className="lead">Free, open source, no account. Your files stay on your computer.</p>
        </div>
        <div>
          <div className="systems" role="group" aria-label="Install with">
            {WAYS.map((way) => (
              <button
                key={way.name}
                type="button"
                aria-pressed={way === chosen}
                onClick={() => setChosen(way)}
              >
                {way.name}
              </button>
            ))}
          </div>
          <div className="install-panel">
            {chosen.steps.map((step) => (
              <div key={step.commands[0]}>
                {step.label && <p>{step.label}</p>}
                {step.commands.map((c) => (
                  <Command key={c}>{c}</Command>
                ))}
              </div>
            ))}
            <p className="install-note">{chosen.note}</p>
          </div>
          <p className="install-after">
            Then run <code>morph doctor</code>. It checks for FFmpeg, Pandoc and the other programs
            morph can use, and says what each one adds.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ── add a format ── */

export function Extend() {
  return (
    <section className="extend wrap" id="extend">
      <div>
        <h2>Missing a format? Add one file.</h2>
        <p className="lead">
          A converter is one Python function. Put it in <code>morph/converters/</code> and morph
          finds it. Everything that can reach <code>foo</code> can then become <code>bar</code> too.
        </p>
        <p>
          <a className="link" href={`${REPO}#adding-a-new-conversion-is-trivial`}>
            How to contribute
          </a>
        </p>
      </div>
      <pre tabIndex={0} aria-label="Example converter">
        {`from pathlib import Path
from ..registry import ConversionResult, register

`}
        <mark
          style={{ background: paintKind("code").base, color: paintKind("code").ink }}
        >{`@register("foo", "bar", backend="mytool", family="image")`}</mark>
        {`
def foo_to_bar(input_path: Path, output_path: Path, **options):
    ...
    return ConversionResult(output=output_path)`}
      </pre>
    </section>
  );
}

export function Footer() {
  return (
    <footer>
      <div className="spectrum" aria-hidden>
        {kinds.map((k) => (
          <span
            key={k.id}
            style={{ background: paintKind(k.id).base, flexGrow: k.formats.length }}
          />
        ))}
      </div>
      <div className="wrap footer-row">
        <p>
          Made by <a href="https://hariharen.space">Hariharen</a>. MIT licence.
        </p>
        <nav aria-label="More">
          <a href={REPO}>GitHub</a>
          <a href={`${REPO}/releases/tag/v${stats.version}`}>What’s new in {stats.version}</a>
          <a href="https://hariharen9.github.io/morph/formats-map.html">Format map</a>
          <a href="https://pypi.org/project/morphconv/">PyPI</a>
          <a href={`${REPO}/issues`}>Report a problem</a>
        </nav>
      </div>
    </footer>
  );
}
