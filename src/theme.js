import upstream from '../vendor/karakeep-globals.css?raw';

const names = ["background","foreground","panel","card","primary","primary-foreground",
  "muted","muted-foreground","accent","destructive","border","input","ring","radius"];
for (const [source,target] of [[":root",":root"],[".dark",":root[data-theme=dark]"]]) {
  const block = upstream.split(source + " {")[1]?.split("}")[0];
  if (!block) throw new Error("Karakeep theme block missing: " + source);
  const tokens = names.flatMap(name => {
    const value = block.match(new RegExp("--"+name+":\\s*([^;]+);"))?.[1];
    return value ? ["--"+name+":"+(name==="radius" ? value : "hsl("+value+")")] : [];
  });
  const style = document.createElement("style");
  style.textContent = target + "{" + tokens.join(";") + "}";
  document.head.append(style);
}
