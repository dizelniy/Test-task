import { describe, expect, it } from "vitest";
import { Water } from "@/lib/water";

function run(water: Water, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) water.step(1 / 60);
}

function calmWater() {
  const water = new Water();
  water.resize(1000, 800);
  water.jumpTo(400);
  water.swell = 0;
  return water;
}

describe("Water", () => {
  it("плавно приходит к заданному уровню", () => {
    const water = calmWater();
    water.moveTo(700, 0.5);
    run(water, 0.2);
    expect(water.level).toBeGreaterThan(400);
    expect(water.level).toBeLessThan(700);
    run(water, 5);
    expect(water.level).toBeCloseTo(700, 0);
  });

  it("от всплеска расходится волна, а потом поверхность успокаивается", () => {
    const water = calmWater();
    water.push(500, 20);
    run(water, 0.1);
    expect(Math.abs(water.surfaceAt(500) - 400)).toBeGreaterThan(1);
    run(water, 20);
    expect(water.surfaceAt(500)).toBeCloseTo(400, 0);
  });

  it("не взрывается от частых сильных толчков", () => {
    const water = calmWater();
    for (let i = 0; i < 300; i++) {
      water.push(Math.abs(Math.sin(i)) * 1000, 60);
      water.step(1 / 60);
    }
    expect(Math.abs(water.surfaceAt(300) - 400)).toBeLessThan(200);
  });

  it("капля падает, исчезает в воде и толкает поверхность", () => {
    const water = calmWater();
    water.drip(500, 100);
    expect(water.drops).toHaveLength(1);
    run(water, 1);
    expect(water.drops).toHaveLength(0);
  });

  it("при отключённых анимациях сразу занимает нужный уровень и не волнуется", () => {
    const water = calmWater();
    water.still = true;
    water.moveTo(600, 3);
    water.splash(500, 40);
    water.step(1 / 60);
    expect(water.surfaceAt(500)).toBe(600);
    expect(water.drops).toHaveLength(0);
  });
});
