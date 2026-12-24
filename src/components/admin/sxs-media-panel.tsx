"use client";

import { useState } from "react";
import { formatPixels, formatWeight, heavyPictureBytes, heavyVideoBytes, knownWeight, mediaNote } from "@/lib/media-facts";
import { readManyPixels } from "@/lib/media-pixels";
import type { SxsMedium } from "@/lib/sxs-media";

type Fact = { pixels?: { width: number; height: number } | null; weight?: number | null };

/// The landing page's pictures and videos in the order of the page, each with its size in pixels
/// and its weight once the editor asks (23 Dec 2026). The list is the saved page's; the pixel
/// size is read in this browser and the weight through /api/admin/media-facts.
export function SxsMediaPanel({ media }: { media: readonly SxsMedium[] }) {
  const [facts, setFacts] = useState<Record<string, Fact>>({});
  const [reading, setReading] = useState(false);
  const [read, setRead] = useState(0);
  const [asked, setAsked] = useState(false);
  const pictures = media.filter((item) => item.kind === "picture").length;
  // What is read: every file on the page, and the designed one it replaced where there is one.
  const addresses = [...new Set(media.flatMap((item) => (item.designedSrc ? [item.src, item.designedSrc] : [item.src])))];
  const heavy = media.filter((item) => {
    const weight = facts[item.src]?.weight;
    return knownWeight(weight) && weight > (item.kind === "picture" ? heavyPictureBytes : heavyVideoBytes);
  }).length;

  async function readSizes() {
    setReading(true);
    setRead(0);
    let done = 0;
    const weights = fetch("/api/admin/media-facts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ urls: addresses }) })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { facts?: Record<string, { weight: number | null } | null> } | null) => {
        if (!data?.facts) return;
        setFacts((current) => {
          const next = { ...current };
          for (const [url, fact] of Object.entries(data.facts as Record<string, { weight: number | null } | null>)) next[url] = { ...next[url], weight: fact?.weight ?? null };
          return next;
        });
      })
      .catch(() => undefined);
    await Promise.all([
      readManyPixels(addresses, (address, pixels) => {
        done += 1;
        setRead(done);
        setFacts((current) => ({ ...current, [address]: { ...current[address], pixels } }));
      }),
      weights,
    ]);
    setReading(false);
    setAsked(true);
  }

  const cell = (address: string, label: string) => {
    const fact = facts[address];
    const pixels = fact?.pixels;
    return <>{pixels ? <span>{formatPixels(pixels.width, pixels.height)}</span> : asked && !reading && fact && fact.pixels === null ? <span className="cms-muted">could not be read</span> : <span className="cms-muted">{reading ? "…" : ""}</span>}{label ? <small>{label}</small> : null}</>;
  };

  return <details className="cms-card cms-card--settings cms-sections-panel cms-media-panel" id="page-media">
    <summary>
      <div className="cms-card-intro">
        <span className="cms-eyebrow">Saved pictures and videos</span>
        <h2>Pictures and videos on this page</h2>
        <p className="cms-muted">{media.length} file{media.length === 1 ? "" : "s"} in the order of the page: {pictures} picture{pictures === 1 ? "" : "s"}, {media.length - pictures} video{media.length - pictures === 1 ? "" : "s"}.{asked && !reading ? ` ${heavy} heavy for a web page.` : " Choose “Read sizes and weights” to see the size in pixels and the weight of each."} A picture changed in the form below is listed here once it is saved.</p>
      </div>
      <button type="button" className="cms-btn cms-btn--small" onClick={readSizes} disabled={reading || !addresses.length}>{reading ? `Reading… ${read} of ${addresses.length}` : "Read sizes and weights"}</button>
    </summary>
    {media.length ? <div className="cms-media-panel__scroll"><table className="cms-table cms-media-table">
      <thead><tr><th>Where</th><th>File</th><th>Size in pixels</th><th>Weight</th><th>Note</th></tr></thead>
      <tbody>{media.map((item, index) => {
        const fact = facts[item.src];
        const pixels = fact?.pixels;
        const weight = fact?.weight;
        const note = mediaNote(item.kind, weight, pixels?.width, item.use);
        return <tr key={`${item.src}-${index}`}>
          <td>{item.section}</td>
          <td title={item.src}>{item.label}{item.designed ? <small>designed file</small> : null}</td>
          <td>{cell(item.src, item.designedSrc && facts[item.designedSrc]?.pixels ? `designed file: ${formatPixels(facts[item.designedSrc]?.pixels?.width, facts[item.designedSrc]?.pixels?.height)}` : "")}</td>
          <td>{knownWeight(weight) ? formatWeight(weight) : <span className="cms-muted">{asked && !reading && fact ? "not read" : ""}</span>}{item.designedSrc && knownWeight(facts[item.designedSrc]?.weight) ? <small>{`designed file: ${formatWeight(facts[item.designedSrc]?.weight)}`}</small> : null}</td>
          <td className={note ? "cms-media-table__note" : undefined}>{note}</td>
        </tr>;
      })}</tbody>
    </table></div> : <p className="cms-muted">No picture or video is on the page: every section that holds one is switched off.</p>}
  </details>;
}
