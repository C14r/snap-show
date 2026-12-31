import { CSSProperties, useMemo } from 'react';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, Position } from 'geojson';
import countriesAtlas from 'world-atlas/countries-110m.json';
import { GeoCoords, TitleStyleColorConfig } from '@/types/player';
import { TitleFontOption, hexToRgba } from '@/utils/designPresets';
import { formatDistanceKm } from '@/utils/geoUtils';

const MAP_WIDTH = 1280;
const MAP_HEIGHT = 720;
const MAX_MERCATOR_LAT = 82;

function clampLat(lat: number): number {
    return Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat));
}

function projectMercatorNorm(lon: number, lat: number): [number, number] {
    const x = (lon + 180) / 360;
    const rad = (clampLat(lat) * Math.PI) / 180;
    const mercY = Math.log(Math.tan(Math.PI / 4 + rad / 2));
    const y = (1 - mercY / Math.PI) / 2;
    return [x, y];
}

function ringToSvgPath(ring: Position[]): string {
    if (ring.length < 2) return '';
    let d = '';
    let prevX = 0;
    for (let i = 0; i < ring.length; i++) {
        const [x, y] = projectMercatorNorm(ring[i][0], ring[i][1]);
        const sx = (x * 1000).toFixed(3);
        const sy = (y * 1000).toFixed(3);
        if (i === 0 || Math.abs(x - prevX) > 0.5) {
            d += `M${sx} ${sy}`;
        } else {
            d += `L${sx} ${sy}`;
        }
        prevX = x;
    }
    return `${d}Z`;
}

// Convert TopoJSON country polygons to normalized Mercator SVG path strings once at module scope.
const WORLD_COUNTRY_PATHS: string[] = (() => {
    try {
        const topology = countriesAtlas as unknown as Topology<{
            countries: GeometryCollection;
        }>;
        const fc = feature(
            topology,
            topology.objects.countries
        ) as unknown as FeatureCollection;
        const paths: string[] = [];
        for (const feat of fc.features) {
            const geom = feat.geometry;
            if (!geom) continue;
            if (geom.type === 'Polygon') {
                const d = geom.coordinates.map(ringToSvgPath).join(' ');
                if (d) paths.push(d);
            } else if (geom.type === 'MultiPolygon') {
                const d = geom.coordinates
                    .map((poly) => poly.map(ringToSvgPath).join(' '))
                    .join(' ');
                if (d) paths.push(d);
            }
        }
        return paths;
    } catch {
        return [];
    }
})();

interface ViewportTransform {
    cx: number;
    cy: number;
    scale: number;
}

function computeViewport(points: GeoCoords[]): ViewportTransform {
    const projected = points.map((p) => projectMercatorNorm(p.lon, p.lat));
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const [x, y] of projected) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
    }

    if (!Number.isFinite(minX)) {
        return { cx: 500, cy: 500, scale: 1.5 };
    }

    // Use SVG unit space [0..1000]
    minX *= 1000;
    maxX *= 1000;
    minY *= 1000;
    maxY *= 1000;

    // Ensure close regional stops still frame cleanly with recognizable map context
    const minSpanX = 24;
    const minSpanY = 14;
    const rawW = Math.max(maxX - minX, minSpanX);
    const rawH = Math.max(maxY - minY, minSpanY);

    // Extra breathing room so bottom-left typography never overlaps route pins
    const paddedW = rawW * 1.95;
    const paddedH = rawH * 2.15;

    const scaleX = MAP_WIDTH / paddedW;
    const scaleY = MAP_HEIGHT / paddedH;
    const scale = Math.min(Math.max(Math.min(scaleX, scaleY), 1.1), 42);

    const cx = (minX + maxX) / 2;
    // Slight vertical offset down so active route sits slightly above the lower-left label
    const cy = (minY + maxY) / 2 + rawH * 0.08;

    return { cx, cy, scale };
}

function toScreen(coord: GeoCoords, vp: ViewportTransform): [number, number] {
    const [nx, ny] = projectMercatorNorm(coord.lon, coord.lat);
    const sx = (nx * 1000 - vp.cx) * vp.scale + MAP_WIDTH / 2;
    const sy = (ny * 1000 - vp.cy) * vp.scale + MAP_HEIGHT / 2;
    return [sx, sy];
}

function buildCurvedLegPath(a: [number, number], b: [number, number]): string {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return `M${a[0].toFixed(1)} ${a[1].toFixed(1)}`;
    // Gentle arc perpendicular to segment, always curving cleanly upward when near horizontal
    const nx = -dy / dist;
    const ny = dx / dist;
    const curveSign = ny <= 0 ? 1 : -1;
    const bow = Math.min(dist * 0.16, 110) * curveSign;
    const cx = (a[0] + b[0]) / 2 + nx * bow;
    const cy = (a[1] + b[1]) / 2 + ny * bow;
    return `M${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
}

interface RouteMapSlideProps {
    fromCoords: GeoCoords;
    toCoords: GeoCoords;
    fromLabel: string;
    toLabel: string;
    visitedCoords?: GeoCoords[];
    distanceKm?: number;
    showDistance?: boolean;
    durationSec?: number;
    fontConfig: TitleFontOption;
    colors: TitleStyleColorConfig;
    compact?: boolean;
    variant?: 'stage' | 'preview';
    animateKey?: string;
}

export function RouteMapSlide({
    fromCoords,
    toCoords,
    fromLabel,
    toLabel,
    visitedCoords = [],
    distanceKm,
    showDistance = true,
    durationSec = 5,
    fontConfig,
    colors,
    compact = false,
    variant = 'stage',
    animateKey,
}: RouteMapSlideProps) {
    const isPreview = variant === 'preview';

    const geometry = useMemo(() => {
        const allPoints = [...visitedCoords, fromCoords, toCoords];
        const vp = computeViewport(allPoints);
        const fromPt = toScreen(fromCoords, vp);
        const toPt = toScreen(toCoords, vp);
        const visitedPts = visitedCoords.map((c) => toScreen(c, vp));

        const visitedLegs: string[] = [];
        for (let i = 1; i < visitedPts.length; i++) {
            visitedLegs.push(buildCurvedLegPath(visitedPts[i - 1], visitedPts[i]));
        }

        const activeLegPath = buildCurvedLegPath(fromPt, toPt);
        const viewTransform = `translate(${(MAP_WIDTH / 2).toFixed(2)} ${(MAP_HEIGHT / 2).toFixed(2)}) scale(${vp.scale.toFixed(4)}) translate(${(-vp.cx).toFixed(2)} ${(-vp.cy).toFixed(2)})`;

        return { fromPt, toPt, visitedPts, visitedLegs, activeLegPath, viewTransform };
    }, [fromCoords, toCoords, visitedCoords]);

    const drawDurationSec = Math.max(1.2, Math.min(3.4, durationSec * 0.48));
    const accent = colors.accentColor || '#f97316';
    const textMain = colors.textColor || '#f4f4f5';

    return (
        <div
            className="relative w-full h-full overflow-hidden bg-[#09090b] select-none"
            style={
                {
                    '--route-draw-duration': `${drawDurationSec.toFixed(2)}s`,
                } as CSSProperties
            }
        >
            <svg
                viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
                preserveAspectRatio="xMidYMid slice"
                className="w-full h-full block"
                aria-hidden="true"
            >
                <defs>
                    <radialGradient id="route-ocean-vignette" cx="50%" cy="46%" r="72%">
                        <stop offset="0%" stopColor="#121216" />
                        <stop offset="100%" stopColor="#09090b" />
                    </radialGradient>
                </defs>

                <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#route-ocean-vignette)" />

                <g transform={geometry.viewTransform}>
                    {WORLD_COUNTRY_PATHS.map((d, idx) => (
                        <path
                            key={idx}
                            d={d}
                            fill="#18181d"
                            stroke="#2e2e36"
                            strokeWidth={isPreview ? 0.75 : 1}
                            vectorEffect="non-scaling-stroke"
                        />
                    ))}
                </g>

                {/* Previously visited route segments */}
                {geometry.visitedLegs.map((d, idx) => (
                    <path
                        key={`v-leg-${idx}`}
                        d={d}
                        fill="none"
                        stroke="rgba(244,244,245,0.22)"
                        strokeWidth={isPreview ? 1.4 : 2}
                        strokeLinecap="round"
                        strokeDasharray={isPreview ? '4 4' : '5 6'}
                    />
                ))}

                {/* Active route arc */}
                <path
                    key={animateKey ?? `${fromLabel}->${toLabel}`}
                    d={geometry.activeLegPath}
                    fill="none"
                    stroke={accent}
                    strokeWidth={isPreview ? 2.6 : 3.5}
                    strokeLinecap="round"
                    pathLength={1}
                    className={isPreview ? '' : 'route-draw-path'}
                />

                {/* Soft glow under active route */}
                {!isPreview && (
                    <path
                        key={`glow-${animateKey ?? `${fromLabel}->${toLabel}`}`}
                        d={geometry.activeLegPath}
                        fill="none"
                        stroke={hexToRgba(accent, 0.25)}
                        strokeWidth={11}
                        strokeLinecap="round"
                        pathLength={1}
                        className="route-draw-path"
                    />
                )}

                {/* Visited pins */}
                {geometry.visitedPts.map((pt, idx) => (
                    <circle
                        key={`v-pt-${idx}`}
                        cx={pt[0]}
                        cy={pt[1]}
                        r={isPreview ? 3.2 : 4}
                        fill="#2e2e36"
                        stroke="rgba(244,244,245,0.45)"
                        strokeWidth={1.5}
                    />
                ))}

                {/* Origin pin */}
                <circle
                    cx={geometry.fromPt[0]}
                    cy={geometry.fromPt[1]}
                    r={isPreview ? 4.5 : 5.5}
                    fill="#18181d"
                    stroke={hexToRgba(textMain, 0.85)}
                    strokeWidth={2}
                />

                {/* Destination pin */}
                {!isPreview && (
                    <circle
                        cx={geometry.toPt[0]}
                        cy={geometry.toPt[1]}
                        r={9}
                        fill="none"
                        stroke={accent}
                        strokeWidth={2}
                        className="route-pin-pulse"
                    />
                )}
                <circle
                    cx={geometry.toPt[0]}
                    cy={geometry.toPt[1]}
                    r={isPreview ? 5.5 : 7}
                    fill={accent}
                    stroke="#09090b"
                    strokeWidth={2.5}
                />
            </svg>

            {/* Bottom-left editorial scrim */}
            <div
                className="absolute inset-0 pointer-events-none"
                style={{
                    background:
                        'linear-gradient(to top, rgba(9,9,11,0.86) 0%, rgba(9,9,11,0.28) 32%, rgba(9,9,11,0) 62%)',
                }}
            />

            {/* Unboxed route typography */}
            <div
                className={`absolute left-0 right-0 bottom-0 z-10 flex flex-col ${
                    isPreview
                        ? compact
                            ? 'p-3 gap-0.5'
                            : 'p-5 gap-1'
                        : 'px-[6vw] pb-[6.5vh] gap-2'
                }`}
            >
                <div
                    className={`flex items-baseline flex-wrap gap-x-3 gap-y-1 leading-tight ${
                        isPreview ? (compact ? 'text-sm' : 'text-lg sm:text-xl') : ''
                    }`}
                    style={{
                        ...(isPreview ? {} : { fontSize: 'clamp(1.6rem, 3.6vw, 3.2rem)' }),
                        fontFamily: fontConfig.family,
                        fontWeight: fontConfig.fontWeight,
                        letterSpacing: fontConfig.letterSpacing,
                        color: textMain,
                    }}
                >
                    <span style={{ color: hexToRgba(textMain, 0.72) }}>{fromLabel}</span>
                    <span style={{ color: accent }} aria-hidden="true">
                        →
                    </span>
                    <span>{toLabel}</span>
                </div>

                {showDistance && typeof distanceKm === 'number' && distanceKm > 0 && (
                    <p
                        className={`tabular-nums font-medium tracking-[0.06em] ${
                            isPreview
                                ? compact
                                    ? 'text-[11px]'
                                    : 'text-xs sm:text-sm'
                                : 'text-sm md:text-base'
                        }`}
                        style={{ color: hexToRgba(textMain, 0.62) }}
                    >
                        {formatDistanceKm(distanceKm)}
                    </p>
                )}
            </div>
        </div>
    );
}
