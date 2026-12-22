import { beforeEach, describe, expect, it, vi } from "vitest";
import { POINTS, Sea } from "@/lib/sea";

let sea: Sea;

function flow(seconds: number) {
  for (let i = 0; i < seconds * 60; i++) sea.step(1 / 60);
}

const middle = () => sea.edge.reduce((sum, edge) => sum + edge, 0) / sea.edge.length;

beforeEach(() => {
  sea = new Sea();
  sea.resize(1200, 800);
});

describe("море", () => {
  it("доходит до нужного места и там остаётся", () => {
    sea.moveTo(() => 0.5, 0.5);
    flow(6);
    expect(sea.position).toBeCloseTo(0.5, 2);
    expect(middle()).toBeGreaterThan(1200 * 0.45);
    expect(middle()).toBeLessThan(1200 * 0.55);
  });

  it("движется плавно, без скачка", () => {
    sea.moveTo(() => 0.5, 1);
    flow(8);
    const before = sea.position;
    sea.moveTo(() => 0.1, 1);
    sea.step(1 / 60);
    expect(before - sea.position).toBeLessThan(0.02);
  });

  it("не теряет место, когда блок, к которому оно привязано, исчез со страницы", () => {
    const goal = vi.fn(() => 0.5);
    sea.moveTo(goal, 0.5);
    flow(6);
    goal.mockImplementation(() => {
      throw new Error("блока больше нет");
    });
    expect(() => sea.moveTo(() => 0.3, 0.5)).not.toThrow();
  });

  it("накатывает на берег и возвращается, а песок за волной остаётся мокрым", () => {
    sea.moveTo(() => 0.5, 0.2);
    flow(20);
    const calm = sea.position;
    sea.surge(0.4);
    let nearest = calm;
    for (let i = 0; i < 60; i++) {
      sea.step(1 / 60);
      nearest = Math.min(nearest, sea.position);
    }
    expect(nearest).toBeLessThan(calm - 0.02);
    expect(sea.wet[48]).toBeLessThan(sea.edge[48]);
    flow(10);
    expect(sea.position).toBeCloseTo(calm, 2);
  });

  it("стоит на месте, если в системе отключены анимации", () => {
    sea.still = true;
    sea.moveTo(() => 0.5, 5);
    sea.step(1 / 60);
    const line = [...sea.edge];
    sea.surge(1);
    sea.touch(1100, 400, 1);
    flow(1);
    expect(sea.position).toBe(0.5);
    expect([...sea.edge]).toEqual(line);
    expect(sea.rings).toEqual([]);
  });

  it("пускает круги только по воде, и они гаснут", () => {
    sea.moveTo(() => 0.5, 0.2);
    flow(4);
    sea.touch(100, 400, 1);
    expect(sea.rings).toHaveLength(0);
    sea.touch(1100, 400, 1);
    expect(sea.rings).toHaveLength(1);
    flow(3);
    expect(sea.rings).toHaveLength(0);
  });
});

describe("обрезка по линии прибоя", () => {
  beforeEach(() => {
    sea.moveTo(() => 0.5, 0.2);
    flow(4);
  });

  it("не трогает блок на своей стороне и прячет на чужой", () => {
    const onSand = { left: 50, top: 100, right: 300, bottom: 300 };
    const inWater = { left: 900, top: 100, right: 1150, bottom: 300 };
    expect(sea.clip(onSand, "sand")).toBe("none");
    expect(sea.clip(onSand, "sea")).toBe("inset(100%)");
    expect(sea.clip(inWater, "sea")).toBe("none");
    expect(sea.clip(inWater, "sand")).toBe("inset(100%)");
  });

  it("режет блок, который лежит поперёк берега, по одной и той же линии", () => {
    const title = { left: 50, top: 60, right: 1100, bottom: 220 };
    const line = (path: string) => path.slice("polygon(".length).split(", ").slice(0, -2);
    const sand = line(sea.clip(title, "sand"));
    expect(sand.length).toBeGreaterThan(3);
    expect(line(sea.clip(title, "sea"))).toEqual(sand);
  });

  it("на узком экране берег лежит поперёк: песок сверху, вода снизу", () => {
    sea.resize(400, 800);
    flow(1);
    expect(sea.isWater(200, 100)).toBe(false);
    expect(sea.isWater(200, 700)).toBe(true);
    expect(sea.clip({ left: 20, top: 20, right: 380, bottom: 200 }, "sand")).toBe("none");
    expect(sea.clip({ left: 20, top: 20, right: 380, bottom: 780 }, "sand")).toMatch(/^polygon/);
  });

  it("считает линию для каждого отрезка экрана", () => {
    expect(sea.edge).toHaveLength(POINTS + 1);
    expect([...sea.edge].every(Number.isFinite)).toBe(true);
  });
});
