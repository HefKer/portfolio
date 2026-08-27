// The resume page carries a schema.org/Person block, and no other page does.
//
// Both halves are checked against real renders rather than by reading the
// source: "only this page emits it" is a claim about output, and the way it
// gets broken is someone lifting the block into the layout, where it would
// quietly appear on every page.
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { beforeAll, describe, expect, it } from "vitest";
import { resume } from "../data/resume";
import { personJsonLd } from "../data/resume-json-ld";
import ResumePage from "../pages/resume.astro";
import PrintRoute from "../pages/resume/print.astro";
import Home from "../pages/index.astro";
import NotFound from "../pages/404.astro";

/** Global: a second block must be findable, not shadowed by the first. */
const JSON_LD = /<script[^>]*application\/ld\+json[^>]*>[\s\S]*?<\/script>/g;

let resumeHtml: string;

beforeAll(async () => {
  resumeHtml = await (await AstroContainer.create()).renderToString(ResumePage);
});

describe("the resume page", () => {
  it("emits exactly one JSON-LD block", () => {
    expect(resumeHtml.match(JSON_LD) ?? []).toHaveLength(1);
  });

  it("emits the Person built from the resume source", () => {
    const parsed = JSON.parse(resumeHtml.match(JSON_LD)![0].replace(/<[^>]*>/g, ""));
    // The container has no `site`, so the page omits `url` here — everything
    // else must match the block the module builds from the same source.
    expect(parsed).toEqual(personJsonLd(resume));
  });
});

describe("every other page", () => {
  it.each([
    ["the print route", PrintRoute],
    ["the landing page", Home],
    ["the 404 page", NotFound],
  ])("leaves %s clean", async (_name, route) => {
    const html = await (await AstroContainer.create()).renderToString(route);
    // `match`, not `toMatch`: a global regex carries `lastIndex`, and `toMatch`
    // advances it — which would let a later route pass on a stale offset.
    expect(html.match(JSON_LD)).toBeNull();
  });
});
