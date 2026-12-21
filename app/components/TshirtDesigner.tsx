"use client";

import type {
  Canvas as FabricCanvas,
  FabricObject,
  IText as FabricIText,
} from "fabric";
import { useEffect, useRef, useState } from "react";
import { isSavedDesign, type SavedDesign } from "@/lib/designs";

type Props = {
  onSaved: (design: SavedDesign) => void;
};

type SelectionDetails = {
  text: string;
  fill: string;
  fontSize: number;
};

const shirtColors = [
  { name: "White", value: "#f8f7f3" },
  { name: "Black", value: "#34333a" },
  { name: "Navy", value: "#30445d" },
  { name: "Sage", value: "#91a78f" },
  { name: "Rose", value: "#d9a5a1" },
  { name: "Yellow", value: "#e6c77e" },
];

const designColors = ["#20232d", "#ffffff", "#6f79df", "#c45e4c", "#43816a", "#e1a835"];
const initialShirtColor = shirtColors[0].value;
const initialDesignColor = designColors[0];
const shirtPath =
  "M 390 150 L 310 180 L 210 280 L 270 360 L 330 310 L 330 850 L 670 850 L 670 310 L 730 360 L 790 280 L 690 180 L 610 150 Q 590 250 500 250 Q 410 250 390 150 Z";
const shirtDetailsSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
  <defs>
    <clipPath id="shirt-shape"><path d="${shirtPath}"/></clipPath>
    <linearGradient id="fabric-shading" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#555b68" stop-opacity=".1"/>
      <stop offset=".2" stop-color="#fff" stop-opacity=".11"/>
      <stop offset=".52" stop-color="#fff" stop-opacity=".02"/>
      <stop offset=".8" stop-color="#fff" stop-opacity=".1"/>
      <stop offset="1" stop-color="#555b68" stop-opacity=".12"/>
    </linearGradient>
    <pattern id="weave" width="8" height="8" patternUnits="userSpaceOnUse">
      <path d="M0 1 H8 M1 0 V8" fill="none" stroke="#777" stroke-opacity=".07" stroke-width=".4"/>
    </pattern>
  </defs>
  <g clip-path="url(#shirt-shape)">
    <path d="${shirtPath}" fill="url(#fabric-shading)"/>
    <path d="${shirtPath}" fill="url(#weave)" opacity=".58"/>
  </g>
  <path d="M 390 150 Q 410 250 500 250 Q 590 250 610 150" fill="none" stroke="#666b75" stroke-opacity=".38" stroke-width="9"/>
  <path d="M 397 156 Q 417 241 500 241 Q 583 241 603 156" fill="none" stroke="#fff" stroke-opacity=".56" stroke-width="3"/>
  <path d="M 390 153 L 310 183 M 610 153 L 690 183" fill="none" stroke="#777d88" stroke-opacity=".25" stroke-width="3"/>
  <path d="M 272 352 L 328 305 M 728 352 L 672 305" fill="none" stroke="#737985" stroke-opacity=".36" stroke-width="4"/>
  <path d="M 278 357 L 331 312 M 722 357 L 669 312" fill="none" stroke="#fff" stroke-opacity=".58" stroke-width="2"/>
  <path d="M 335 322 V 831 M 665 322 V 831" fill="none" stroke="#69707b" stroke-opacity=".22" stroke-width="2"/>
  <path d="M 333 833 Q 500 848 667 833 M 333 842 Q 500 857 667 842" fill="none" stroke="#69707b" stroke-opacity=".3" stroke-width="2"/>
  <path d="M 275 348 L 326 307 M 725 348 L 674 307" fill="none" stroke="#fff" stroke-opacity=".54" stroke-width="2" stroke-dasharray="3 7"/>
</svg>`;

export default function TshirtDesigner({ onSaved }: Props) {
  const elementRef = useRef<HTMLCanvasElement>(null);
  const canvasRef = useRef<FabricCanvas | null>(null);
  const shirtRef = useRef<FabricObject[]>([]);
  const selectedTextRef = useRef<FabricIText | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false);
  const [shirtColor, setShirtColor] = useState(initialShirtColor);
  const [designColor, setDesignColor] = useState(initialDesignColor);
  const [selected, setSelected] = useState<SelectionDetails | null>(null);
  const [designName, setDesignName] = useState("My T-shirt design");
  const [imageError, setImageError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    let editor: FabricCanvas | null = null;
    let shirt: FabricObject[] = [];

    async function initializeCanvas() {
      try {
        const fabric = await import("fabric");
        if (!active || !elementRef.current) return;

        editor = new fabric.Canvas(elementRef.current, {
          width: 1000,
          height: 1000,
          backgroundColor: "#ffffff",
          preserveObjectStacking: true,
          selection: false,
          uniformScaling: true,
        });

        const shirtShape = new fabric.Path(shirtPath, {
          left: 500,
          top: 500,
          originX: "center",
          originY: "center",
          fill: initialShirtColor,
          stroke: "#34343a",
          strokeWidth: 4,
          shadow: new fabric.Shadow({
            color: "rgba(35, 38, 51, 0.1)",
            blur: 18,
            offsetX: 0,
            offsetY: 10,
          }),
          selectable: false,
          evented: false,
          objectCaching: false,
        });
        shirt = [shirtShape];
        const shirtDetails = await fabric.FabricImage.fromURL(
          `data:image/svg+xml;charset=utf-8,${encodeURIComponent(shirtDetailsSvg)}`,
        );
        if (!active) return;
        shirtDetails.set({
          left: 0,
          top: 0,
          originX: "left",
          originY: "top",
          selectable: false,
          evented: false,
          objectCaching: false,
        });
        const printArea = new fabric.Rect({
          left: 500,
          top: 540,
          width: 320,
          height: 410,
          fill: "rgba(255,255,255,0)",
          stroke: "#f05252",
          strokeWidth: 3,
          strokeDashArray: [14, 10],
          selectable: false,
          evented: false,
        });
        editor.add(shirtShape, shirtDetails, printArea);

        const initialText = new fabric.IText("YOUR DESIGN", {
          left: 500,
          top: 530,
          originX: "center",
          originY: "center",
          fontFamily: "Arial",
          fontSize: 40,
          fontWeight: "bold",
          fill: initialDesignColor,
          textAlign: "center",
          editable: true,
          cornerColor: "#6f79df",
          borderColor: "#6f79df",
          transparentCorners: false,
        });
        editor.add(initialText);
        editor.setActiveObject(initialText);

        const updateSelection = () => {
          const current = editor?.getActiveObject();
          if (!current || shirt.includes(current) || !(current instanceof fabric.IText)) {
            selectedTextRef.current = null;
            setSelected(null);
            return;
          }
          selectedTextRef.current = current;
          setSelected({
            text: current.text,
            fill: typeof current.fill === "string" ? current.fill : initialDesignColor,
            fontSize: current.fontSize,
          });
        };
        editor.on("selection:created", updateSelection);
        editor.on("selection:updated", updateSelection);
        editor.on("selection:cleared", updateSelection);
        editor.on("object:modified", updateSelection);

        canvasRef.current = editor;
        shirtRef.current = shirt;
        setReady(true);
        updateSelection();
        editor.requestRenderAll();
      } catch (error) {
        console.error("Could not initialize the T-shirt designer.", error);
        setImageError("The design canvas could not be initialized. Refresh and try again.");
      }
    }

    void initializeCanvas();
    return () => {
      active = false;
      canvasRef.current = null;
      shirtRef.current = [];
      selectedTextRef.current = null;
      setReady(false);
      if (editor) void editor.dispose();
    };
  }, []);

  function updateActiveText(update: Partial<SelectionDetails>) {
    const canvas = canvasRef.current;
    const activeText = selectedTextRef.current;
    if (!canvas || !activeText || !selected) return;
    activeText.set(update);
    canvas.requestRenderAll();
    setSelected((current) => current ? { ...current, ...update } : current);
  }

  function changeShirtColor(color: string) {
    setShirtColor(color);
    shirtRef.current.forEach((part) => part.set("fill", color));
    canvasRef.current?.requestRenderAll();
  }

  function addText() {
    void import("fabric").then((fabric) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const text = new fabric.IText("New text", {
        left: 500,
        top: 530,
        originX: "center",
        originY: "center",
        fontFamily: "Arial",
        fontSize: 42,
        fill: designColor,
        textAlign: "center",
        editable: true,
        cornerColor: "#6f79df",
        borderColor: "#6f79df",
        transparentCorners: false,
      });
      canvas.add(text);
      canvas.setActiveObject(text);
      canvas.requestRenderAll();
    }).catch((error: unknown) => {
      console.error("Could not add text to the T-shirt design.", error);
      setImageError("Could not add text to the design.");
    });
  }

  async function addImage(file: File | undefined) {
    if (!file) return;
    setImageError("");
    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      setImageError("Choose an image smaller than 10 MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"].includes(file.type)) {
      setImageError("Use a JPG, PNG, WebP, AVIF, or GIF image.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const url = URL.createObjectURL(file);
    try {
      const fabric = await import("fabric");
      const image = await fabric.FabricImage.fromURL(url);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const maxWidth = 210;
      const maxHeight = 210;
      const scale = Math.min(maxWidth / image.width, maxHeight / image.height, 1);
      image.set({
        left: 500,
        top: 530,
        originX: "center",
        originY: "center",
        scaleX: scale,
        scaleY: scale,
        cornerColor: "#6f79df",
        borderColor: "#6f79df",
        transparentCorners: false,
      });
      canvas.add(image);
      canvas.setActiveObject(image);
      canvas.requestRenderAll();
    } catch (error) {
      console.error("Could not add image to the T-shirt design.", error);
      setImageError("The selected image could not be added.");
    } finally {
      URL.revokeObjectURL(url);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function removeSelected() {
    const canvas = canvasRef.current;
    const activeObject = canvas?.getActiveObject();
    if (!canvas || !activeObject || shirtRef.current.includes(activeObject)) return;
    canvas.remove(activeObject);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    setSelected(null);
  }

  function downloadDesign() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `${designName.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "t-shirt-design"}.png`;
    link.href = canvas.toDataURL({
      format: "png",
      multiplier: 1.2,
    });
    link.click();
  }

  async function saveDesign() {
    const canvas = canvasRef.current;
    const name = designName.trim();
    if (!canvas || !name) {
      setSaveError("Enter a name for your T-shirt design.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const dataUrl = canvas.toDataURL({ format: "png", multiplier: 1.2 });
      const blob = await (await fetch(dataUrl)).blob();
      const formData = new FormData();
      formData.set("name", name);
      formData.set("image", blob, "t-shirt-design.png");
      const response = await fetch("/api/designs", {
        method: "POST",
        body: formData,
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result
            ? String(result.error)
            : "Could not save your T-shirt design.";
        throw new Error(message);
      }
      if (!isSavedDesign(result)) {
        throw new Error("The saved design response has an invalid format.");
      }
      onSaved(result);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Could not save your T-shirt design.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="tshirt-editor">
      <div className="tshirt-editor-preview">
        <div className="tshirt-editor-heading">
          <div>
            <h2>T-shirt canvas</h2>
            <p>Flat T-shirt mockup with fabric texture, stitching, and a printable area.</p>
          </div>
          <span className={`preview-live ${ready ? "" : "preview-loading"}`}>
            <i /> {ready ? "Ready" : "Loading"}
          </span>
        </div>
        <div className="fabric-canvas-wrap">
          <canvas ref={elementRef} aria-label="Interactive T-shirt design canvas" />
        </div>
        <div className="tshirt-editor-footer">
          <p>Dashed outline marks the printable area. Select an object to edit it.</p>
          <div className="tshirt-export-actions">
            <button type="button" className="secondary-button" disabled={!ready} onClick={downloadDesign}>Download PNG</button>
            <button type="button" className="primary-button" disabled={!ready || saving || !designName.trim()} onClick={() => void saveDesign()}>{saving ? "Saving..." : "Save design"}</button>
          </div>
        </div>
        {saveError && <p className="image-feedback error-feedback" role="alert">{saveError}</p>}
      </div>

      <div className="tshirt-editor-tools">
        <div className="designer-control-heading">
          <h2>T-shirt design</h2>
          <p>Add artwork and customize your shirt.</p>
        </div>
        <label className="designer-label">Design name
          <input maxLength={100} value={designName} onChange={(event) => setDesignName(event.target.value)} />
        </label>
        <div className="designer-color-field">
          <span>Shirt color</span>
          <div className="color-swatches">
            {shirtColors.map((color) => (
              <button
                type="button"
                key={color.value}
                className={`color-swatch ${shirtColor === color.value ? "selected" : ""}`}
                style={{ backgroundColor: color.value }}
                aria-label={`Set shirt color ${color.name}`}
                aria-pressed={shirtColor === color.value}
                onClick={() => changeShirtColor(color.value)}
              />
            ))}
            <label className="custom-color-swatch" title="Custom shirt color">
              <span>+</span>
              <input type="color" aria-label="Custom shirt color" value={shirtColor} onChange={(event) => changeShirtColor(event.target.value)} />
            </label>
          </div>
        </div>
        <div className="tshirt-tool-buttons">
          <button type="button" className="secondary-button" disabled={!ready} onClick={addText}>Add text</button>
          <button type="button" className="secondary-button" disabled={!ready} onClick={() => fileInputRef.current?.click()}>Add image/logo</button>
          <input ref={fileInputRef} className="visually-hidden-file" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" aria-label="Choose image or logo" onChange={(event) => void addImage(event.target.files?.[0])} />
        </div>
        {imageError && <p className="image-feedback error-feedback" role="alert">{imageError}</p>}
        <div className="designer-color-field">
          <span>Artwork color</span>
          <div className="color-swatches">
            {designColors.map((color) => (
              <button
                type="button"
                key={color}
                className={`color-swatch ${designColor === color ? "selected" : ""}`}
                style={{ backgroundColor: color }}
                aria-label={`Set artwork color ${color}`}
                aria-pressed={designColor === color}
                onClick={() => {
                  setDesignColor(color);
                  updateActiveText({ fill: color });
                }}
              />
            ))}
            <label className="custom-color-swatch" title="Custom artwork color">
              <span>+</span>
              <input type="color" aria-label="Custom artwork color" value={designColor} onChange={(event) => {
                setDesignColor(event.target.value);
                updateActiveText({ fill: event.target.value });
              }} />
            </label>
          </div>
        </div>
        {selected && <div className="selected-object-tools">
          <p className="selected-object-title">Selected text</p>
          <label className="designer-label">Text
            <input maxLength={80} value={selected.text} onChange={(event) => updateActiveText({ text: event.target.value })} />
          </label>
          <label className="designer-label">Font size
            <input type="range" min="16" max="112" value={selected.fontSize} onChange={(event) => updateActiveText({ fontSize: Number(event.target.value) })} />
            <span className="range-value">{selected.fontSize}px</span>
          </label>
          <button type="button" className="delete-image-button remove-design-object" onClick={removeSelected}>Remove selected text</button>
        </div>}
        {!selected && <button type="button" className="delete-image-button" disabled={!ready} onClick={removeSelected}>Remove selected object</button>}
        <p className="designer-tip">Use the handles to resize or rotate text and logos. T-shirt designs save to the Images library.</p>
      </div>
    </section>
  );
}
