import { describe, expect, it } from "vitest";
import { fitPage } from "./fit.js";

const settings = { pageSize: "12x9", orientation: "portrait" };
const PORTRAIT = 3 / 4;
const LANDSCAPE = 3 / 2;
const page = (count, layoutId) => ({ images: Array(count).fill({}), layoutId });

describe("fitPage", () => {
  it("stacks two landscape photos on a portrait page", () => {
    expect(fitPage(page(2, "2-70-30"), [LANDSCAPE, LANDSCAPE], settings).layoutId).toBe("2-horizontal");
  });

  it("fills the page even when that cuts a lone landscape photo", () => {
    expect(fitPage(page(1), [LANDSCAPE], settings).layoutId).toBe("1-fullpage");
  });

  it("moves a landscape photo into the wide cell", () => {
    const fit = fitPage(page(5, "5-in-row"), [LANDSCAPE, PORTRAIT, PORTRAIT, PORTRAIT, PORTRAIT], settings);
    const wideCell = fit.order.indexOf(0);
    expect(fit.layoutId).toBe("5-featured-wide-foot");
    expect(wideCell).toBe(4);
  });

  it("keeps the featured photo featured", () => {
    // Photo 0 had the only large cell, even though photo 1 would suit a large cell equally well.
    const fit = fitPage(page(3, "3-large-left"), [PORTRAIT, PORTRAIT, PORTRAIT], settings);
    const pick = fitPage(page(5, "5-featured-top-left"), Array(5).fill(PORTRAIT), settings);
    expect(fit.order).toHaveLength(3);
    expect(pick.order[0]).toBe(0);
  });
});
