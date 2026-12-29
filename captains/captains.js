/* The captain lineup Ian picked on Dec 25 (20 VRoid Hub models), and how each model's parts are coloured.
   The models themselves live in models/<key>.json (base64, the page host doesn't serve .vrm files);
   models/index.json says which ones have arrived, and is written when the files are converted. */
export const ROSTER = [
  { k: "savi_space", n: 1, race: "veil", sex: "m", label: "Savi", by: "白い白米", credit: false, note: "Default Veil man", extra: true },
  { k: "gnome_kimono", n: 17, race: "veil", sex: "m", label: "Gnome", by: "ネセネセ", credit: true, extra: true },
  { k: "ramasoon", n: 18, race: "veil", sex: "m", label: "Ramasoon", by: "ネセネセ", credit: true, note: "Sword off", extra: true },
  { k: "ao_space", n: 5, race: "veil", sex: "f", label: "Ao", by: "白い白米", credit: false, note: "Default Veil woman", extra: true },
  { k: "misaki", n: 21, race: "veil", sex: "f", label: "Blue dark elf", by: "misaki", credit: false },
  { k: "rin", n: 23, race: "veil", sex: "f", label: "Elf woman", by: "りん", credit: true, note: "Armour in Veil colours" },
  { k: "leonidas", n: 3, race: "meridian", sex: "m", label: "Leonidas", by: "BeanMChocolate", credit: false },
  { k: "tatsu", n: 25, race: "meridian", sex: "m", label: "Tatsu", by: "オヲタツ", credit: false, note: "Maybe, with stylized colours" },
  { k: "soldier", n: 26, race: "meridian", sex: "m", label: "Visor soldier", by: "jin", credit: false, note: "Gear removable and paintable" },
  { k: "hayato", n: 27, race: "meridian", sex: "m", label: "Hayato", by: "Free Slope", credit: false },
  { k: "koke", n: 7, race: "meridian", sex: "f", label: "Koke", by: "moss", credit: false },
  { k: "honoka", n: 28, race: "meridian", sex: "f", label: "Honoka", by: "ぽーたー", credit: false },
  { k: "cyber", n: 29, race: "meridian", sex: "f", label: "Cyber-chan", by: "ichiei", credit: false },
  { k: "ogaron", n: 33, race: "kahn", sex: "m", label: "Ogaron", by: "Vain", credit: true },
  { k: "vain", n: 34, race: "kahn", sex: "m", label: "Vain", by: "Vain", credit: false, extra: true },
  { k: "gravitron", n: 35, race: "kahn", sex: "m", label: "Gravitron", by: "Vain", credit: false, extra: true },
  { k: "fem_oni", n: 13, race: "kahn", sex: "f", label: "Female oni", by: "ᴮᵉʳᵘᵗʰⁱᵉˡ", credit: true },
  { k: "fuhaji", n: 15, race: "kahn", sex: "f", label: "Horned swordswoman", by: "帝国妖異対策局", credit: true, note: "Swords off" },
  { k: "demonlord", n: 16, race: "kahn", sex: "f", label: "Demon Lord", by: "Demonlord", credit: false, note: "Hair red" },
  { k: "evoltron", n: 39, race: "kahn", sex: "m", label: "Evoltron", by: "Vain", credit: true }
];
/* the test captain from before, used only until the real files arrive */
export const TEST_MODEL = { k: "aria", race: "any", sex: "f", label: "Test captain", by: "yyyyy", credit: false, file: "vrm/meridian_f_1k.json" };

/* ---- parts: what each material is, so colours land in the right place ----
   VRoid Studio names its materials like N00_000_00_Body_00_SKIN, N00_000_Hair_00_HAIR_01, N00_010_01_Onepiece_00_CLOTH.
   Roles: skin, hair, brow, eyes (recoloured from the race palette), suit, vest, belt, boots (outfit colours),
   keep (left as made), hide (never shown, like a sword). A model's own rules (in models/index.json) come first. */
export const baseName = n => n.replace(/ \(Outline\)$/, "").replace(/ \(Instance\)/g, "");
export function roleOf(name, cfg = {}) {
  const b = baseName(name);
  for (const [re, role] of cfg.roles || []) if (new RegExp(re, "i").test(b)) return role;
  if (/EyeIris/i.test(b)) return "eyes";
  if (/FaceBrow/i.test(b)) return "brow";
  if (/Eye(White|Highlight|line|Extra)|FaceMouth|FaceEyeline|FaceEyelash|_FACE$/i.test(b)) return "keep";
  if (/_SKIN/i.test(b)) return "skin";
  if (/_HAIR/i.test(b)) return "hair";
  if (/Onepiece|Bottoms/i.test(b)) return "suit";
  if (/Shoes/i.test(b)) return "boots";
  if (/Tops/i.test(b)) return cfg.hasOnepiece || cfg.hasBottoms ? "vest" : "suit";
  if (/Accessory|_CLOTH/i.test(b)) return "belt";
  return "keep";
}
/* friendly names for the outfit colour rows; a model can rename them */
export const ROLE_LABEL = { suit: "Suit", vest: "Jacket and vest", belt: "Gear and trim", boots: "Boots" };
