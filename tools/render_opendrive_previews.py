"""Render north-up catalog overview PNGs from OpenDRIVE plan-view geometry."""

import argparse
import math
from pathlib import Path
import xml.etree.ElementTree as ET

from PIL import Image, ImageDraw, ImageFont


WIDTH = 1280
HEIGHT = 560
PLOT = (30, 24, WIDTH - 30, HEIGHT - 54)
BACKGROUND = (17, 34, 32, 255)
GRID = (48, 78, 70, 180)
ROAD_GLOW = (51, 128, 101, 190)
ROAD = (153, 213, 160, 255)
TEXT = (213, 238, 210, 255)


def polynomial(element, value, prefix):
    return sum(float(element.get(prefix + key, 0)) * value**power
               for power, key in enumerate(("a", "b", "c", "d")))


def sample_geometry(geometry, spacing=2.0):
    x = float(geometry.get("x"))
    y = float(geometry.get("y"))
    heading = float(geometry.get("hdg"))
    length = float(geometry.get("length"))
    primitive = next(iter(geometry), None)
    if primitive is None or length <= 0:
        return []
    steps = max(1, math.ceil(length / spacing))
    distances = [length * index / steps for index in range(steps + 1)]

    if primitive.tag == "line":
        return [(x + distance * math.cos(heading), y + distance * math.sin(heading))
                for distance in distances]
    if primitive.tag == "arc":
        curvature = float(primitive.get("curvature"))
        if abs(curvature) < 1e-12:
            return [(x + distance * math.cos(heading), y + distance * math.sin(heading))
                    for distance in distances]
        return [(
            x + (math.sin(heading + curvature * distance) - math.sin(heading)) / curvature,
            y - (math.cos(heading + curvature * distance) - math.cos(heading)) / curvature,
        ) for distance in distances]
    if primitive.tag == "spiral":
        start = float(primitive.get("curvStart"))
        end = float(primitive.get("curvEnd"))
        points = [(x, y)]
        current_x, current_y, angle, previous = x, y, heading, 0.0
        for distance in distances[1:]:
            delta = distance - previous
            middle = (previous + distance) / 2
            curvature = start + (end - start) * middle / length
            middle_angle = angle + curvature * delta / 2
            current_x += math.cos(middle_angle) * delta
            current_y += math.sin(middle_angle) * delta
            angle += curvature * delta
            points.append((current_x, current_y))
            previous = distance
        return points
    if primitive.tag == "poly3":
        points = []
        for distance in distances:
            u = distance
            v = polynomial(primitive, distance, "")
            points.append((x + u * math.cos(heading) - v * math.sin(heading),
                           y + u * math.sin(heading) + v * math.cos(heading)))
        return points
    if primitive.tag == "paramPoly3":
        normalized = primitive.get("pRange", "normalized") == "normalized"
        points = []
        for distance in distances:
            parameter = distance / length if normalized else distance
            u = polynomial(primitive, parameter, "u")
            v = polynomial(primitive, parameter, "v")
            points.append((x + u * math.cos(heading) - v * math.sin(heading),
                           y + u * math.sin(heading) + v * math.cos(heading)))
        return points
    return []


def road_lines(source):
    root = ET.parse(source).getroot()
    lines = []
    for geometry in root.findall("./road/planView/geometry"):
        points = sample_geometry(geometry)
        if len(points) > 1:
            lines.append(points)
    if not lines:
        raise ValueError(f"OpenDRIVE contains no supported plan-view geometry: {source}")
    return lines


def nice_step(span, target=10):
    raw = max(span / target, 1e-9)
    magnitude = 10 ** math.floor(math.log10(raw))
    for multiplier in (1, 2, 5, 10):
        if raw <= multiplier * magnitude:
            return multiplier * magnitude
    return 10 * magnitude


def font(size, bold=False):
    names = ("DejaVuSans-Bold.ttf", "arialbd.ttf") if bold else ("DejaVuSans.ttf", "arial.ttf")
    for name in names:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def render(source, destination, title):
    lines = road_lines(source)
    points = [point for line in lines for point in line]
    min_x, max_x = min(point[0] for point in points), max(point[0] for point in points)
    min_y, max_y = min(point[1] for point in points), max(point[1] for point in points)
    span_x = max(max_x - min_x, 1)
    span_y = max(max_y - min_y, 1)
    left, top, right, bottom = PLOT
    scale = min((right - left) / span_x, (bottom - top) / span_y)
    center_x = (min_x + max_x) / 2
    center_y = (min_y + max_y) / 2
    plot_center_x = (left + right) / 2
    plot_center_y = (top + bottom) / 2

    def screen(point):
        return (plot_center_x + (point[0] - center_x) * scale,
                plot_center_y - (point[1] - center_y) * scale)

    image = Image.new("RGBA", (WIDTH, HEIGHT), BACKGROUND)
    grid = ImageDraw.Draw(image)
    step = nice_step(max(span_x, span_y))
    first_x = math.floor(min_x / step) * step
    first_y = math.floor(min_y / step) * step
    value = first_x
    while value <= max_x + step:
        x_pos = screen((value, center_y))[0]
        grid.line((x_pos, 0, x_pos, HEIGHT), fill=GRID, width=1)
        value += step
    value = first_y
    while value <= max_y + step:
        y_pos = screen((center_x, value))[1]
        grid.line((0, y_pos, WIDTH, y_pos), fill=GRID, width=1)
        value += step

    roads = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(roads)
    for line in lines:
        pixels = [screen(point) for point in line]
        draw.line(pixels, fill=ROAD_GLOW, width=8, joint="curve")
    for line in lines:
        pixels = [screen(point) for point in line]
        draw.line(pixels, fill=ROAD, width=3, joint="curve")
    image = Image.alpha_composite(image, roads)

    labels = ImageDraw.Draw(image)
    labels.text((30, HEIGHT - 37), f"{title} · OpenDRIVE road network", fill=TEXT, font=font(18, True))
    scale_length = max(value for value in (20, 50, 100, 200, 500, 1000) if value * scale <= 150)
    scale_pixels = scale_length * scale
    start_x = WIDTH - 30 - scale_pixels
    y_pos = HEIGHT - 28
    labels.line((start_x, y_pos, WIDTH - 30, y_pos), fill=ROAD, width=2)
    labels.text((WIDTH - 30, y_pos - 12), f"{scale_length:g} m", fill=TEXT,
                font=font(17, True), anchor="rm")

    destination.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(destination, "PNG", optimize=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--title", required=True)
    args = parser.parse_args()
    render(args.source, args.destination, args.title)


if __name__ == "__main__":
    main()
