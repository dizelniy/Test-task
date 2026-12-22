import { MAX_RINGS, POINTS, type Sea } from "./sea";
import { FRAGMENT, VERTEX } from "./sea-shader";

type Painter = {
  canvas: HTMLCanvasElement;
  paint: (sea: Sea, scale: number) => void;
};

/** Рисует море на видеокарте, а если она недоступна — попроще, на обычном холсте. */
export function createPainter(): Painter {
  // Холст помнит первый выбранный способ рисования, поэтому у каждого способа он свой.
  return createShaderPainter() ?? createSimplePainter();
}

function createShaderPainter(): Painter | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl || isSoftware(gl)) return null;
  const program = createProgram(gl);
  if (!program) return null;

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const point = gl.getAttribLocation(program, "point");
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 4, gl.FLOAT, false, 0, 0);

  const names = ["screen", "unit", "time", "wide", "calm", "rings"] as const;
  const uniforms = Object.fromEntries(
    names.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Record<(typeof names)[number], WebGLUniformLocation>;

  // Полоса из двух рядов вершин: по одной паре на каждую точку прибоя.
  const strip = new Float32Array((POINTS + 1) * 8);
  const rings = new Float32Array(MAX_RINGS * 4);

  const paint: Painter["paint"] = (sea, scale) => {
    fit(canvas, sea, scale);
    gl.viewport(0, 0, canvas.width, canvas.height);

    const { width, height, isWide, edge, wet } = sea;
    for (let i = 0; i <= POINTS; i++) {
      const share = i / POINTS;
      const ends = isWide
        ? [0, share * height, width, share * height]
        : [share * width, 0, share * width, height];
      strip.set([ends[0], ends[1], edge[i], wet[i], ends[2], ends[3], edge[i], wet[i]], i * 8);
    }
    gl.bufferData(gl.ARRAY_BUFFER, strip, gl.DYNAMIC_DRAW);

    rings.fill(0);
    sea.rings.forEach(({ x, y, age, force }, i) => rings.set([x, y, age, force], i * 4));
    const { left, top, right, bottom } = sea.calm ?? { left: 0, top: 0, right: 0, bottom: 0 };

    gl.uniform2f(uniforms.screen, width, height);
    gl.uniform1f(uniforms.unit, sea.unit);
    gl.uniform1f(uniforms.time, sea.time);
    gl.uniform1f(uniforms.wide, isWide ? 1 : 0);
    gl.uniform4f(uniforms.calm, left, top, right, bottom);
    gl.uniform4fv(uniforms.rings, rings);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, (POINTS + 1) * 2);
  };

  return { canvas, paint };
}

/** Без видеокарты браузер считает шейдер процессором, и вся страница начинает тормозить. */
function isSoftware(gl: WebGLRenderingContext) {
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  return /swiftshader|llvmpipe|software|basic render/i.test(renderer);
}

function createProgram(gl: WebGLRenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

function createSimplePainter(): Painter {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  const paint: Painter["paint"] = (sea, scale) => {
    if (!context) return;
    fit(canvas, sea, scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);

    const { width, height, isWide, edge } = sea;
    context.fillStyle = "#f4ece2";
    context.fillRect(0, 0, width, height);

    const line = new Path2D();
    edge.forEach((across, i) => {
      const along = i / POINTS;
      if (isWide) line.lineTo(across, along * height);
      else line.lineTo(along * width, across);
    });
    const body = new Path2D(line);
    body.lineTo(width, height);
    body.lineTo(isWide ? width : 0, isWide ? 0 : height);

    const from = Math.min(...edge);
    const depth = isWide
      ? context.createLinearGradient(from, 0, from + sea.unit * 0.4, 0)
      : context.createLinearGradient(0, from, 0, from + sea.unit * 0.4);
    depth.addColorStop(0, "#86dcd3");
    depth.addColorStop(0.35, "#0d8593");
    depth.addColorStop(1, "#034f6b");
    context.fillStyle = depth;
    context.fill(body);

    context.strokeStyle = "#fff";
    context.lineWidth = 9;
    context.lineJoin = "round";
    context.stroke(line);
  };

  return { canvas, paint };
}

function fit(canvas: HTMLCanvasElement, { width, height }: Sea, scale: number) {
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
}
