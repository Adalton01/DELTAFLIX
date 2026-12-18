/* Build the 18 original, self-contained vector profile portraits. */
var fs = require("fs");
var path = require("path");
var dir = path.resolve(__dirname, "../prototipos/DeltaflixTeste/img/avatares");
var data = [
  ["av-delta", "portrait", "#172238", "#ed3448", "#f3c6a2", "#101521", "#6d91d5"],
  ["av-estrela", "astronaut", "#182743", "#ffcf63", "#f1c4a0", "#49352c", "#dceaff"],
  ["av-foguete", "pilot", "#2b1f40", "#f18158", "#d99770", "#30262d", "#9c79d1"],
  ["av-gato", "cat", "#30243c", "#d98c62", "#f3d6bb", "#704b3d", "#f8c870"],
  ["av-cachorro", "dog", "#25374a", "#e8b45e", "#f2d1aa", "#77573c", "#8ec7b0"],
  ["av-panda", "panda", "#293746", "#f4eee3", "#171d28", "#313b4d", "#8dc8c3"],
  ["av-alien", "alien", "#153b3d", "#62d9b0", "#8ef0cf", "#183d42", "#8e9df4"],
  ["av-robo", "robot", "#273547", "#6ed0da", "#d7e9ef", "#33475c", "#f28c75"],
  ["av-coracao", "portrait", "#492b40", "#e987a1", "#c88767", "#291f30", "#f7cbd7"],
  ["av-fantasma", "ghost", "#292c50", "#bbadff", "#f6f3ff", "#7672b9", "#8be3e0"],
  ["av-tigre", "tiger", "#503425", "#f2a342", "#ffe0ab", "#4a3028", "#e95b48"],
  ["av-unicornio", "unicorn", "#3c2e61", "#e8a9dc", "#fff1fc", "#8667bb", "#87d9ee"],
  ["av-lua", "portrait", "#202c49", "#9eb7e7", "#d6aa8d", "#27263c", "#e6d17f"],
  ["av-fogo", "portrait", "#48242d", "#f06a42", "#a96851", "#26232d", "#f5b24e"],
  ["av-musica", "dj", "#322743", "#ba83e8", "#e9b98e", "#382631", "#74d1d0"],
  ["av-girafa", "giraffe", "#493928", "#f2c459", "#f4d99c", "#a25e39", "#a1d3a4"],
  ["av-polvo", "octopus", "#38274f", "#d875bd", "#f4c9ed", "#7a3985", "#83c8e8"],
  ["av-aviao", "pilot", "#1d3444", "#62afc3", "#d5a17e", "#303541", "#e8c267"]
];
function make(a) {
  var id=a[0], kind=a[1], bg=a[2], coat=a[3], skin=a[4], hair=a[5], accent=a[6];
  var shape="";
  if(kind==="portrait" || kind==="pilot" || kind==="dj") {
    shape='<path d="M19 128c3-22 19-34 45-34s42 12 45 34" fill="'+coat+'"/><path d="M31 128c5-17 16-25 33-25s28 8 33 25" fill="'+accent+'" opacity=".4"/><path d="M47 85h34v20c-8 10-26 10-34 0z" fill="'+skin+'"/><ellipse cx="64" cy="57" rx="34" ry="39" fill="'+skin+'"/><path d="M30 55c-2-27 13-43 36-43 24 0 38 17 34 45-7-5-11-15-13-24-13 11-33 16-55 15z" fill="'+hair+'"/><path d="M35 54c-9-5-13 4-8 15 2 5 6 8 10 8" fill="'+skin+'"/><path d="M93 54c9-5 13 4 8 15-2 5-6 8-10 8" fill="'+skin+'"/><ellipse cx="52" cy="61" rx="3" ry="4" fill="#202331"/><ellipse cx="76" cy="61" rx="3" ry="4" fill="#202331"/><path d="M57 78q7 5 14 0" fill="none" stroke="#8d514c" stroke-width="3" stroke-linecap="round"/><path d="M44 51q8-6 16 0m4 0q8-6 16 0" fill="none" stroke="'+hair+'" stroke-width="4" stroke-linecap="round"/>';
    if(kind==="pilot") { shape+='<path d="M29 45q35-28 70 0l-5 9H34z" fill="'+accent+'"/><path d="M25 51h78" stroke="#f4f5f7" stroke-width="4" stroke-linecap="round"/><path d="M45 53h38" stroke="#92dbe5" stroke-width="7" stroke-linecap="round" opacity=".85"/>'; }
    if(kind==="dj") { shape+='<path d="M31 60V48a33 33 0 0 1 66 0v12" fill="none" stroke="'+accent+'" stroke-width="8"/><rect x="25" y="54" width="13" height="25" rx="6" fill="'+accent+'"/><rect x="90" y="54" width="13" height="25" rx="6" fill="'+accent+'"/>'; }
    if(id==="av-coracao") { shape+='<path d="M85 25c-5-8-17-3-17 5 0-8-12-13-17-5-6 10 17 24 17 24s23-14 17-24" fill="#ff647e" stroke="#ffe4ec" stroke-width="2"/>'; }
  } else if(kind==="cat" || kind==="tiger" || kind==="giraffe") {
    shape='<path d="M24 53 20 24l28 17m56 12 4-29-28 17" fill="'+coat+'" stroke="'+accent+'" stroke-width="5" stroke-linejoin="round"/><ellipse cx="64" cy="66" rx="42" ry="39" fill="'+coat+'"/><path d="M39 77q25 23 50 0-6 28-25 28T39 77" fill="'+skin+'"/><ellipse cx="49" cy="65" rx="4" ry="5" fill="#222333"/><ellipse cx="79" cy="65" rx="4" ry="5" fill="#222333"/><path d="m60 78 4-4 4 4-4 4z" fill="#553641"/><path d="M64 82v7m0 0q-8 7-15 0m15 0q8 7 15 0" fill="none" stroke="#67464a" stroke-width="2.5" stroke-linecap="round"/><path d="M32 81 13 77m20 9-19 2m69-7 19-4m-19 9 19 2" stroke="'+skin+'" stroke-width="2" stroke-linecap="round"/>';
    if(kind==="tiger") { shape+='<path d="M42 39 51 54 57 38m14 0 7 16 9-15M29 62l13 5-13 8m70-13-13 5 13 8" fill="none" stroke="#422b28" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'; }
    if(kind==="giraffe") { shape='<path d="M41 44 36 18l10 15m36 11 5-26-10 15" fill="none" stroke="'+coat+'" stroke-width="8" stroke-linecap="round"/><ellipse cx="64" cy="68" rx="39" ry="38" fill="'+skin+'"/><path d="M32 64 20 53l2 30 14 4m60-23 12-11-2 30-14 4" fill="'+coat+'"/><circle cx="49" cy="66" r="4" fill="#222333"/><circle cx="79" cy="66" r="4" fill="#222333"/><ellipse cx="64" cy="83" rx="15" ry="10" fill="#f2e7c8"/><path d="m60 80 4-3 4 3-4 4z" fill="#694849"/><path d="M39 45l10 5-7 8-9-4m48-9-10 5 7 8 9-4m-43 29 9-4 6 8-9 4m25-8 8-5 8 6-9 6" fill="'+coat+'"/>'; }
  } else if(kind==="dog") {
    shape='<path d="M37 44Q12 22 20 68q4 20 21 17m50-41q25-22 17 24-4 20-21 17" fill="'+hair+'"/><ellipse cx="64" cy="66" rx="39" ry="39" fill="'+coat+'"/><ellipse cx="50" cy="64" rx="4" ry="5" fill="#202331"/><ellipse cx="78" cy="64" rx="4" ry="5" fill="#202331"/><ellipse cx="64" cy="82" rx="20" ry="16" fill="'+skin+'"/><ellipse cx="64" cy="77" rx="7" ry="5" fill="#3c3033"/><path d="M64 82v8q-8 8-15 0m15 0q8 8 15 0" fill="none" stroke="#64464a" stroke-width="3" stroke-linecap="round"/><path d="M35 49q29-26 58 0" fill="none" stroke="'+accent+'" stroke-width="7" stroke-linecap="round"/>';
  } else if(kind==="panda") {
    shape='<ellipse cx="38" cy="39" rx="17" ry="19" fill="'+hair+'"/><ellipse cx="90" cy="39" rx="17" ry="19" fill="'+hair+'"/><ellipse cx="64" cy="67" rx="42" ry="39" fill="'+skin+'"/><ellipse cx="49" cy="65" rx="12" ry="15" transform="rotate(28 49 65)" fill="'+hair+'"/><ellipse cx="79" cy="65" rx="12" ry="15" transform="rotate(-28 79 65)" fill="'+hair+'"/><circle cx="50" cy="64" r="4" fill="#f7d96b"/><circle cx="78" cy="64" r="4" fill="#f7d96b"/><ellipse cx="64" cy="81" rx="17" ry="12" fill="#fff"/><path d="m60 78 4-4 4 4-4 4z" fill="#252b36"/><path d="M64 82v5q-7 6-12 0m12 0q7 6 12 0" fill="none" stroke="#252b36" stroke-width="2.5" stroke-linecap="round"/><path d="M39 103q25-19 50 0l14 25H25z" fill="'+coat+'"/>';
  } else if(kind==="alien") {
    shape='<path d="M26 58Q28 18 64 17q36 1 38 41 0 45-38 56-38-11-38-56" fill="'+coat+'"/><ellipse cx="48" cy="63" rx="11" ry="17" transform="rotate(20 48 63)" fill="#131d36"/><ellipse cx="80" cy="63" rx="11" ry="17" transform="rotate(-20 80 63)" fill="#131d36"/><ellipse cx="49" cy="61" rx="4" ry="7" fill="'+accent+'"/><ellipse cx="79" cy="61" rx="4" ry="7" fill="'+accent+'"/><path d="M54 88q10 8 20 0" fill="none" stroke="#187866" stroke-width="3" stroke-linecap="round"/><circle cx="33" cy="38" r="4" fill="'+accent+'"/><circle cx="93" cy="38" r="4" fill="'+accent+'"/>';
  } else if(kind==="robot") {
    shape='<path d="M64 20v-8m-7 0h14" stroke="'+accent+'" stroke-width="4" stroke-linecap="round"/><rect x="27" y="30" width="74" height="68" rx="19" fill="'+coat+'" stroke="'+accent+'" stroke-width="4"/><rect x="37" y="42" width="54" height="38" rx="12" fill="#131a29"/><circle cx="52" cy="60" r="7" fill="'+accent+'"/><circle cx="76" cy="60" r="7" fill="'+accent+'"/><path d="M52 73q12 9 24 0" fill="none" stroke="#e9f7ff" stroke-width="3" stroke-linecap="round"/><path d="M19 54h8m74 0h8M47 98v13m34-13v13" stroke="'+accent+'" stroke-width="6" stroke-linecap="round"/><rect x="49" y="110" width="30" height="9" rx="4" fill="'+coat+'"/>';
  } else if(kind==="ghost") {
    shape='<path d="M25 111V61q0-39 39-39t39 39v51l-16-10-12 11-11-11-12 11-12-11z" fill="'+skin+'" stroke="'+accent+'" stroke-width="5" stroke-linejoin="round"/><ellipse cx="50" cy="64" rx="5" ry="8" fill="#37314f"/><ellipse cx="78" cy="64" rx="5" ry="8" fill="#37314f"/><ellipse cx="64" cy="83" rx="8" ry="6" fill="#a68ddd"/><circle cx="39" cy="47" r="4" fill="#fff" opacity=".8"/>';
  } else if(kind==="unicorn") {
    shape='<path d="m62 39 5-31 18 27" fill="'+accent+'" stroke="#fff1bc" stroke-width="3" stroke-linejoin="round"/><path d="M34 51 26 30l23 10m47 11 8-21-23 10" fill="'+skin+'" stroke="'+accent+'" stroke-width="4" stroke-linejoin="round"/><ellipse cx="64" cy="70" rx="37" ry="37" fill="'+skin+'"/><path d="M32 52q10-27 33-19 22 7 33 23-15-6-26-13-9 15-40 9" fill="'+coat+'"/><circle cx="51" cy="69" r="4" fill="#45334e"/><circle cx="77" cy="69" r="4" fill="#45334e"/><path d="M57 85q7 5 14 0" fill="none" stroke="#bd758e" stroke-width="3" stroke-linecap="round"/><path d="M36 50q-15 11-7 24m64-22q15 11 7 24" fill="none" stroke="'+accent+'" stroke-width="7" stroke-linecap="round"/>';
  } else if(kind==="octopus") {
    shape='<path d="M24 87q-9 8-4 20t18-3q-5 17 7 18t16-14q5 20 18 14t7-20q12 13 21 4t-3-20" fill="'+coat+'" stroke="'+accent+'" stroke-width="4"/><path d="M25 69q0-42 39-42t39 42q0 27-39 27T25 69" fill="'+coat+'"/><ellipse cx="49" cy="67" rx="9" ry="12" fill="#fff"/><ellipse cx="79" cy="67" rx="9" ry="12" fill="#fff"/><circle cx="51" cy="68" r="4" fill="#26243a"/><circle cx="77" cy="68" r="4" fill="#26243a"/><path d="M57 82q7 5 14 0" fill="none" stroke="#6d3c73" stroke-width="3" stroke-linecap="round"/><circle cx="35" cy="45" r="4" fill="'+accent+'"/><circle cx="91" cy="45" r="4" fill="'+accent+'"/>';
  }
  var svg='<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" role="img"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+bg+'"/><stop offset="1" stop-color="'+coat+'" stop-opacity=".72"/></linearGradient><radialGradient id="v"><stop stop-color="#fff" stop-opacity=".13"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient></defs><circle cx="64" cy="64" r="63" fill="url(#g)"/><circle cx="64" cy="64" r="59" fill="none" stroke="'+accent+'" stroke-opacity=".7" stroke-width="2"/><circle cx="64" cy="64" r="57" fill="url(#v)"/><path d="M16 30l3 7 7 3-7 3-3 7-3-7-7-3 7-3zm93 48 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff" opacity=".55"/>'+shape+'<circle cx="64" cy="64" r="62" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2"/></svg>';
  fs.writeFileSync(path.join(dir,id+".svg"),svg,"utf8");
}
data.forEach(make);
var fallback='<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><defs><linearGradient id="f" x2="1" y2="1"><stop stop-color="#20283a"/><stop offset="1" stop-color="#541f2c"/></linearGradient></defs><circle cx="64" cy="64" r="62" fill="url(#f)"/><circle cx="64" cy="64" r="48" fill="none" stroke="#e50914" stroke-width="4"/><path d="M35 87q29-35 58 0v14H35zm8-28a21 21 0 1 1 42 0 21 21 0 0 1-42 0" fill="#e7c4a9"/><path d="M41 60q-3-25 23-25 24 0 18 26-16-12-41-1" fill="#222636"/></svg>';
fs.writeFileSync(path.join(dir,"avatar-fallback.svg"),fallback,"utf8");
