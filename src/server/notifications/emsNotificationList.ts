import { arrayCircuit } from "../../core/arrayCircuit";

const descriptions: Record<string,string> = {
  "1024":"Communication with the battery pack controller was lost (alarm).",
  "2024":"Communication with the battery pack controller was interrupted (warning).",
  "2073":"The cell group reported a discharge balancing warning.",
  "2074":"The cell group reported a charge balancing warning.",
  "2014":"EMS reported that a cell group’s temperature was below its warning threshold.",
  "1001":"EMS reported that a cell group’s voltage exceeded its alarm threshold.",
  "2535":"EMS reported an open door.",
};
const labels: Record<string,string> = {
  "1024":"BPC Disconnect Alarm","2024":"BPC Disconnect Warning",
  "2073":"Cell Group Discharge Balancer Warning","2074":"Cell Group Charge Balancer Warning",
  "2014":"Cell Group Low Temperature Warning","1001":"Cell Group High Voltage Alarm","2535":"Open Door Warning",
};
// Code families documented in PRIZM's troubleshooting references. Severity is
// preserved separately from the actual EMS record rather than inferred here.
for(const [codes,label,meaning] of [
  [[1025,2025,3025],"String Controller Disconnect","EMS reported a loss of communication with the string controller."],
  [[1026,2026,3026],"BMS / Phoenix Disconnect","EMS reported a loss of communication with the battery management controller."],
  [[1027,2027,3027],"PCS Disconnect","EMS reported a loss of communication with the inverter (PCS)."],
  [[1028,2028,3028],"Meter Disconnect","EMS reported a loss of communication with the meter."],
  [[1029,2029,3029],"Relay Heartbeat Disconnect","EMS stopped receiving the expected check-in from the protective relay."],
  [[1030,2030,3030],"Low Connected String Count","EMS reported fewer connected battery strings than its configured minimum."],
  [[1046,2046,3046],"Abnormal String Current","EMS reported that the string current reading was abnormal."],
  [[1047,2047,3047],"String Current Delta","EMS reported that the string current differed from its reference group beyond the configured limit."],
  [[1559],"String Fuse Open","EMS reported an open string fuse."],
  [[2534],"Contactor Open Warning","EMS reported an open string contactor. This event alone does not indicate why it opened."],
] as const)for(const code of codes){labels[code]=label;descriptions[code]=meaning;}
const list = (value: unknown): any[] => Array.isArray(value) ? value : [];
const field = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value) : "";

export function buildEmsNotificationList(cache: Record<string,any>, codes: unknown, station: unknown, now = Date.now(), overrides:Record<string,{description:string}> = {}) {
  const reference = new Map(Object.entries(descriptions).map(([code,description])=>[code,{label:labels[code],description}]));
  for (const record of list(codes)) {
    const code = field(record?.code).trim(), description = field(record?.desc).trim();
    if (/^\d+$/.test(code) && description) reference.set(code,{label:description,description:descriptions[code]??"Translation not verified"});
  }
  for(const [code,entry] of Object.entries(overrides))reference.set(code,{label:reference.get(code)?.label??"Unknown EMS code",description:entry.description});
  const coverage = Array.from({length:8}, (_,index) => {
    const array = index+1, entry = cache[array];
    const fetchedAt = field(entry?.lastUpdated) || null;
    const ageMs = fetchedAt ? now-Date.parse(fetchedAt) : NaN;
    const rows = list(entry?.data?.notification);
    const status = !entry?.ok ? "Unavailable" : entry.sourceUsed === "simulated" ? "Simulated" : entry.stale || !Number.isFinite(ageMs) || ageMs>60_000 ? "Stale" : "Available";
    return {array, circuit:arrayCircuit(station,array), fetchedAt, status, count:rows.length};
  });
  const events = coverage.flatMap(feed => list(cache[feed.array]?.data?.notification).map((event,index) => {
    const source = event?.notificationSource, type = event?.notificationType;
    const rawArray = Number(source?.arrayIndex);
    const array = Number.isInteger(rawArray) && rawArray>0 ? rawArray : feed.array;
    const code = field(type?.notificationId).trim(), timestamp = field(event?.timestamp);
    return {
      id:`${feed.array}:${index}`, feedArray:feed.array, feedStatus:feed.status, array, circuit:arrayCircuit(station,array),
      code, label:reference.get(code)?.label ?? "Unknown EMS code", description:reference.get(code)?.description ?? "Translation not verified",
      severity:field(type?.notificationCategory).toUpperCase() || "UNKNOWN",
      timestamp, endpoint:field(source?.endpointType), string:field(source?.stringIndex), bpc:field(source?.batteryPackIndex),
      cellGroup:field(source?.cellGroupIndex), message:field(event?.triggerMessage),
    };
  }));
  for(const event of events)if(event.code&&!reference.has(event.code))reference.set(event.code,{label:event.label,description:event.description});
  return {coverage, events, reference:Array.from(reference,([code,entry])=>({code,...entry})).sort((a,b)=>Number(a.code)-Number(b.code))};
}
