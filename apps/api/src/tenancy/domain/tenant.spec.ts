import { demoTenants } from "../adapters/in-memory/demo-tenants.js";
import { createTenant, slugFromHost } from "./tenant.js";
import { contrast } from "./theme.js";

describe("slugFromHost", () => {
  it.each([
    ["kumo.sammy.app", "kumo"],
    ["KUMO.sammy.app:8443", "kumo"],
    ["sammy.app", null],
    ["www.kumo.sammy.app", null],
    ["kumo.sammy.app.evil.com", null],
    ["kumo-sammy.app", null],
    ["", null],
  ])("%s -> %s", (host, slug) => {
    expect(slugFromHost(host, "sammy.app")).toBe(slug);
  });
});

describe("theme", () => {
  const [tenant] = demoTenants;
  const withPalette = (palette: object) => () =>
    createTenant({ ...tenant, theme: { ...tenant.theme, palette: { ...tenant.theme.palette, ...palette } } });

  it("measures contrast as WCAG does", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });

  it("refuses colors buyers can't read", () => {
    expect(withPalette({ onPrimary: tenant.theme.palette.primary })).toThrow(/"onPrimary" on "primary" is hard to read/);
  });

  it("refuses anything but a hex color, since palettes end up in CSS", () => {
    expect(withPalette({ accent: "red; background: url(//evil)" })).toThrow(/must be a #rrggbb color/);
  });
});
