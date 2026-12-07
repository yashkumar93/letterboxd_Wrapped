"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { key, ranked, type Catalog, type Film } from "@/lib/credits";
import { posterCell } from "@/lib/posters";

function draw(canvas: HTMLCanvasElement, points: number[], rotation: number) {
  const gl = canvas.getContext("webgl");
  if (!gl) return false;
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  if (!vertex || !fragment || !program || !buffer) return false;
  try {
    gl.shaderSource(
      vertex,
      `attribute vec3 point; attribute vec3 color; uniform float angle; varying vec3 tint;
      void main() {
        float z = point.z*cos(angle)-point.x*sin(angle);
        float depth = 1.1 + z*.45;
        gl_Position = vec4((point.x*cos(angle)+point.z*sin(angle))/depth,point.y/depth,0.,1.);
        gl_PointSize = 8./depth;
        tint = color;
      }`,
    );
    gl.shaderSource(
      fragment,
      `precision mediump float; varying vec3 tint;
      void main(){float d=distance(gl_PointCoord,vec2(.5));if(d>.5)discard;gl_FragColor=vec4(tint,1.-d*1.5);}`,
    );
    for (const shader of [vertex, fragment]) {
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return false;
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    ["point", "color"].forEach((name, i) => {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 24, i * 12);
    });
    gl.uniform1f(
      gl.getUniformLocation(program, "angle"),
      (rotation * Math.PI) / 180,
    );
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.045, 0.075, 0.1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, points.length / 6);
    return true;
  } finally {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
  }
}

const palette = [
  [1, 0.55, 0.4],
  [0.5, 0.85, 1],
  [0.67, 1, 0.65],
  [1, 0.8, 0.44],
  [0.85, 0.65, 1],
  [1, 0.63, 0.83],
];

export function PosterGalaxy({
  films,
  catalog,
  onFilm,
}: {
  films: Film[];
  catalog: Catalog;
  onFilm: (film: Film) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [rotation, setRotation] = useState(0);
  const [available, setAvailable] = useState(true);
  const [selected, setSelected] = useState("");
  const { groups, points } = useMemo(() => {
    const unique = [...new Map(films.map((film) => [film.id, film])).values()];
    const genre = (film: Film) =>
      catalog[key(film.title, film.year)]?.genres[0] || "Uncharted";
    const groups = ranked(unique.map(genre)).map(([name]) => ({
      name,
      films: unique.filter((film) => genre(film) === name),
    }));
    const points = groups.flatMap(({ films }, cluster) => {
      const angle = (cluster / groups.length) * Math.PI * 2;
      return films.flatMap((film, i) => {
        const radius = 0.05 + 0.22 * Math.sqrt(i / films.length);
        const offset = (i + 1) * 2.39996;
        return [
          Math.cos(angle) * 0.57 + Math.cos(offset) * radius,
          Math.sin(angle) * 0.61 + Math.sin(offset) * radius,
          Math.sin(film.year + i) * 0.33,
          ...palette[cluster % palette.length],
        ];
      });
    });
    return { groups, points };
  }, [films, catalog]);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const lost = () => setAvailable(false);
    element.addEventListener("webglcontextlost", lost);
    setAvailable(draw(element, points, rotation));
    return () => element.removeEventListener("webglcontextlost", lost);
  }, [points, rotation]);
  const cluster = groups.find((group) => group.name === selected) || groups[0];
  return (
    <section aria-labelledby="galaxy-title">
      <h3 id="galaxy-title">Poster Galaxy</h3>
      <canvas
        ref={canvas}
        width={900}
        height={470}
        className="galaxy"
        hidden={!available}
        aria-hidden="true"
      />
      {available && (
        <label>
          Rotate galaxy
          <input
            type="range"
            min={-180}
            max={180}
            value={rotation}
            onChange={(e) => setRotation(+e.target.value)}
          />
        </label>
      )}
      <div className="tools" aria-label="Genre constellations">
        {groups.map(({ name, films }, i) => (
          <button
            key={name}
            aria-pressed={cluster?.name === name}
            onClick={() => setSelected(name)}
          >
            <span
              aria-hidden="true"
              style={{
                color: `rgb(${palette[i % palette.length].map((v) => Math.round(v * 255)).join(",")})`,
              }}
            >
              ●{" "}
            </span>
            {name} · {films.length}
          </button>
        ))}
      </div>
      {cluster && (
        <div className="wall" aria-label={cluster.name + " films"}>
          {cluster.films.map((film) => {
            const cell = posterCell(film);
            return (
              <button key={film.id} onClick={() => onFilm(film)}>
                {cell !== undefined && (
                  <span
                    aria-hidden="true"
                    className="atlas-poster"
                    style={{
                      backgroundPosition: `${-(cell % 16) * 100}px ${-Math.floor(cell / 16) * 150}px`,
                    }}
                  />
                )}
                {film.title}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
