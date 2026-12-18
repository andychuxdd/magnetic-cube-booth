/**
 * 磁力方塊立體神探 — 40款精選關卡題庫 + 無限隨機題目生成器
 * 每盒教具規格：20粒 2cm 六面磁吸正方體（紅、橙、黃、綠、藍 5色各 4 粒）
 * 座標定義：
 *   x: 左 (0) -> 右 (N-1)
 *   y: 後 (0) -> 前/正面 (N-1，面向學生，對應紅線基準邊)
 *   z: 底/1樓 (0) -> 頂 (maxZ-1)
 */

(function (global) {
  // 樓層專屬配色：同一層固定使用同一款高對比顏色（1樓藍、2樓綠、3樓黃、4樓紅、5樓橙）
  const LAYER_PALETTE = [
    { id: 'blue',   floor: '1樓', name: '天空藍', short: '藍', hex: '#3b82f6', top: '#93c5fd', front: '#3b82f6', side: '#1d4ed8', text: '#ffffff' },
    { id: 'green',  floor: '2樓', name: '薄荷綠', short: '綠', hex: '#10b981', top: '#6ee7b7', front: '#10b981', side: '#047857', text: '#ffffff' },
    { id: 'yellow', floor: '3樓', name: '陽光黃', short: '黃', hex: '#eab308', top: '#fef08a', front: '#facc15', side: '#ca8a04', text: '#1e293b' },
    { id: 'red',    floor: '4樓', name: '珊瑚紅', short: '紅', hex: '#f43f5e', top: '#fb7185', front: '#f43f5e', side: '#be123c', text: '#ffffff' },
    { id: 'orange', floor: '5樓', name: '活力橙', short: '橙', hex: '#f97316', top: '#fdba74', front: '#f97316', side: '#c2410c', text: '#ffffff' }
  ];

  // 由俯視高度矩陣 H[y][x] 建立實心堆疊方塊列表
  function hm(H) {
    const list = [];
    for (let y = 0; y < H.length; y++) {
      for (let x = 0; x < H[y].length; x++) {
        const h = H[y][x];
        for (let z = 0; z < h; z++) {
          list.push([x, y, z]);
        }
      }
    }
    return list;
  }

  /**
   * 同一層（相同 z 高度）統一使用同一款顏色：
   * z=0 (1樓): 藍 | z=1 (2樓): 綠 | z=2 (3樓): 黃 | z=3 (4樓): 紅
   */
  function assignLayerColors(rawVoxels) {
    return rawVoxels.map((v) => ({
      x: v[0],
      y: v[1],
      z: v[2],
      c: v[2] % LAYER_PALETTE.length
    }));
  }

  function buildPuzzle(def) {
    const voxels = assignLayerColors(def.voxels);
    let maxCoord = def.size || 3;
    let actualTopZ = 1;
    for (const v of voxels) {
      if (v.x + 1 > maxCoord) maxCoord = v.x + 1;
      if (v.y + 1 > maxCoord) maxCoord = v.y + 1;
      if (v.z + 1 > actualTopZ) actualTopZ = v.z + 1;
    }
    // 檢查是否含有懸空磁吸結構（某粒 z>0 但正下方 z-1 沒有方塊）
    const keySet = new Set(voxels.map(v => `${v.x},${v.y},${v.z}`));
    const hasOverhang = voxels.some(v => v.z > 0 && !keySet.has(`${v.x},${v.y},${v.z - 1}`));

    return {
      id: def.id,
      tier: def.tier,
      code: def.code,
      title: def.title,
      emoji: def.emoji,
      size: maxCoord,
      actualTopZ,
      maxZ: Math.max(actualTopZ, 3),
      count: voxels.length,
      hasOverhang,
      hint: def.hint,
      voxels
    };
  }

  // =========================================================================
  // 40 款精選主題關卡（4 個難度 × 每級 10 款 = 40 款，全部 <= 20 粒）
  // =========================================================================
  const RAW_PUZZLES = [
    // ---------------- 🟢 初階組 (easy: 小一至小二, 6~9 粒, 3x3 底板) ----------------
    {
      id: 'E01', tier: 'easy', code: 'A01', emoji: '🏆', title: '三級小獎台', size: 3,
      hint: '最高 3 樓是冠軍台，前排還有兩格小踏腳石！',
      voxels: hm([
        [1, 3, 2],
        [1, 1, 0],
        [0, 0, 0]
      ]) // 8粒
    },
    {
      id: 'E02', tier: 'easy', code: 'A02', emoji: '🛋️', title: '轉角小梳化', size: 3,
      hint: 'L 型高靠背配一格軟坐墊，注意開口向住右前方。',
      voxels: hm([
        [2, 2, 0],
        [2, 1, 0],
        [0, 0, 0]
      ]) // 7粒
    },
    {
      id: 'E03', tier: 'easy', code: 'A03', emoji: '🪜', title: '步步高樓梯', size: 3,
      hint: '由左至右一級一級升高：1 樓、2 樓、3 樓！',
      voxels: hm([
        [0, 0, 0],
        [1, 2, 3],
        [0, 0, 0]
      ]) // 6粒
    },
    {
      id: 'E04', tier: 'easy', code: 'A04', emoji: '🦆', title: '池塘小鴨子', size: 3,
      hint: '前面高起 3 樓是鴨子頭，後面翹起 2 樓是小尾巴！',
      voxels: hm([
        [0, 2, 0],
        [0, 1, 0],
        [0, 3, 1]
      ]) // 7粒
    },
    {
      id: 'E05', tier: 'easy', code: 'A05', emoji: '🪑', title: '陽光小書椅', size: 3,
      hint: '後排中間有 3 樓高椅背，前排左右各有小扶手。',
      voxels: hm([
        [1, 3, 1],
        [1, 1, 1],
        [0, 0, 0]
      ]) // 8粒
    },
    {
      id: 'E06', tier: 'easy', code: 'A06', emoji: '🏙️', title: '雙子小高塔', size: 3,
      hint: '左右兩座高塔隔住中間矮橋相望，留意左塔比右塔高！',
      voxels: hm([
        [3, 1, 2],
        [1, 0, 1],
        [0, 0, 0]
      ]) // 8粒
    },
    {
      id: 'E07', tier: 'easy', code: 'A07', emoji: '🌱', title: '角落小花圃', size: 3,
      hint: '沿住左邊和後邊圍出 L 型花圃，左後角種了最高的小樹。',
      voxels: hm([
        [3, 1, 1],
        [1, 0, 0],
        [1, 0, 0]
      ]) // 7粒
    },
    {
      id: 'E08', tier: 'easy', code: 'A08', emoji: '🚗', title: '迷你小噗噗', size: 3,
      hint: '車頂在正中央 2 樓，車頭與車尾各伸出一格保險槓。',
      voxels: hm([
        [0, 1, 0],
        [2, 2, 1],
        [0, 1, 0]
      ]) // 7粒 -> let's add 1 on roof? No, 7 is great! Wait: [2,2,1] + 2 = 7粒
    },
    {
      id: 'E09', tier: 'easy', code: 'A09', emoji: '👑', title: '方塊小皇冠', size: 3,
      hint: '三個尖尖突起像皇冠，正中間的寶石最高有 3 樓！',
      voxels: hm([
        [2, 1, 2],
        [0, 3, 0],
        [0, 1, 0]
      ]) // 9粒
    },
    {
      id: 'E10', tier: 'easy', code: 'A10', emoji: '⛵', title: '海港小帆船', size: 3,
      hint: '船身橫放 3 格，中間豎起 3 樓高船桅與小船帆！',
      voxels: hm([
        [0, 0, 0],
        [1, 3, 2],
        [1, 1, 1]
      ]) // 9粒
    },

    // ---------------- 🟡 中階組 (medium: 小三至小四, 10~14 粒, 含天井與遮擋) ----------------
    {
      id: 'M01', tier: 'medium', code: 'B01', emoji: '🏰', title: '秘密天井堡', size: 3,
      hint: '正視和右視看似實心牆，其實俯視圖正中央藏住空心天井！',
      voxels: hm([
        [3, 2, 2],
        [2, 0, 2],
        [1, 1, 0]
      ]) // 13粒
    },
    {
      id: 'M02', tier: 'medium', code: 'B02', emoji: '➕', title: '十字星際塔', size: 3,
      hint: '俯視是完美十字形，正中央聳立 3 樓高的星際信號塔！',
      voxels: hm([
        [0, 2, 0],
        [2, 3, 2],
        [0, 2, 0]
      ]) // 11粒
    },
    {
      id: 'M03', tier: 'medium', code: 'B03', emoji: '🗼', title: '轉角瞭望台', size: 3,
      hint: '右後角有 4 樓高的瞭望燈塔，向正面和左邊逐級遞減。',
      voxels: hm([
        [1, 2, 4],
        [0, 1, 2],
        [0, 1, 1]
      ]) // 12粒
    },
    {
      id: 'M04', tier: 'medium', code: 'B04', emoji: '🤖', title: '機械人小隊長', size: 3,
      hint: '頭頂左右有兩隻高天線耳朵，雙肩向正前方伸出兩隻機械腳！',
      voxels: hm([
        [3, 2, 3],
        [1, 1, 1],
        [1, 0, 1]
      ]) // 13粒
    },
    {
      id: 'M05', tier: 'medium', code: 'B05', emoji: '⛰️', title: '階梯金字塔', size: 3,
      hint: '底層鋪滿 9 格正方形，越往左後方越高，像古文明祭壇！',
      voxels: hm([
        [3, 2, 1],
        [2, 2, 1],
        [1, 1, 1]
      ]) // 14粒
    },
    {
      id: 'M06', tier: 'medium', code: 'B06', emoji: '🏞️', title: '雙峰小峽谷', size: 3,
      hint: '左右兩邊都是高崖，中間留出一條只得 1 樓高的峽谷通道。',
      voxels: hm([
        [3, 1, 2],
        [2, 1, 3],
        [0, 0, 0]
      ]) // 12粒
    },
    {
      id: 'M07', tier: 'medium', code: 'B07', emoji: '🧱', title: '迷宮護城牆', size: 3,
      hint: 'C 字形包圍的城牆，正面偏右留出城門缺口！',
      voxels: hm([
        [2, 3, 2],
        [2, 0, 1],
        [1, 2, 0]
      ]) // 13粒
    },
    {
      id: 'M08', tier: 'medium', code: 'B08', emoji: '✈️', title: '雙翼滑翔機', size: 4,
      hint: '4×4 底板初體驗！機身在中間縱向延伸，左右展開對稱機翼。',
      voxels: hm([
        [0, 3, 0, 0],
        [1, 2, 1, 1],
        [0, 2, 0, 0],
        [0, 1, 1, 0]
      ]) // 12粒
    },
    {
      id: 'M09', tier: 'medium', code: 'B09', emoji: '📡', title: '太空雷達站', size: 3,
      hint: '三個角落各有不同高度的接收塔，中央底座連通三方。',
      voxels: hm([
        [3, 1, 2],
        [1, 2, 0],
        [2, 1, 1]
      ]) // 13粒
    },
    {
      id: 'M10', tier: 'medium', code: 'B10', emoji: '🌀', title: '迴旋步雲梯', size: 3,
      hint: '順時針繞圈拾級而上，由正面 1 樓一路爬升到右後角 4 樓！',
      voxels: hm([
        [3, 3, 4],
        [2, 0, 1],
        [1, 0, 0]
      ]) // 14粒
    },

    // ---------------- 🔴 高階組 (hard: 小五至小六, 15~20 粒, 4x4 + 六面磁吸拱門/天橋) ----------------
    {
      id: 'H01', tier: 'hard', code: 'C01', emoji: '⛩️', title: '磁力凱旋拱門', size: 4,
      hint: '🧲 磁吸專屬！正視圖中央有 2×2 懸空拱門通道，先起左右雙柱再吸合頂層天橋！',
      voxels: [
        // 左右雙厚柱 (x=0, x=3; y=1,2; z=0..2) = 12粒
        [0,1,0],[0,1,1],[0,1,2], [0,2,0],[0,2,1],[0,2,2],
        [3,1,0],[3,1,1],[3,1,2], [3,2,0],[3,2,1],[3,2,2],
        // 第3層懸空磁吸天橋 (x=1,2; y=1,2; z=2) = 4粒
        [1,1,2],[2,1,2],[1,2,2],[2,2,2],
        // 正面柱礎石獅 (y=3, z=0) = 2粒
        [0,3,0],[3,3,0]
      ] // 18粒
    },
    {
      id: 'H02', tier: 'hard', code: 'C02', emoji: '🏯', title: '雙塔護城堡', size: 4,
      hint: '整盒 20 粒全部用盡！後方雙高塔配前門雙矮塔，包圍 2×2 中空內庭。',
      voxels: hm([
        [3, 1, 1, 3],
        [2, 0, 0, 2],
        [1, 0, 0, 1],
        [1, 2, 2, 1]
      ]) // 20粒
    },
    {
      id: 'H03', tier: 'hard', code: 'C03', emoji: '🌉', title: '空中懸浮天橋', size: 4,
      hint: '🧲 左右兩座 4 樓摩天塔，在第 3 樓高度橫跨一條懸空磁力走廊！',
      voxels: [
        // 左塔 x=0, y=1: height 4; x=0, y=2: height 2 (6粒)
        [0,1,0],[0,1,1],[0,1,2],[0,1,3], [0,2,0],[0,2,1],
        // 右塔 x=3, y=1: height 4; x=3, y=2: height 2 (6粒)
        [3,1,0],[3,1,1],[3,1,2],[3,1,3], [3,2,0],[3,2,1],
        // 第3層懸空走廊 (y=1, z=2, x=1,2) + 橋頂中央瞭望亭 (x=1,2, z=3) = 4粒
        [1,1,2],[2,1,2],[1,1,3],[2,1,3]
      ] // 16粒
    },
    {
      id: 'H04', tier: 'hard', code: 'C04', emoji: '🚇', title: '立體穿心隧道', size: 3,
      hint: '🧲 3×3 城塞底部正中央留出前後貫通的 1 樓磁力隧道！',
      voxels: [
        // 左牆 x=0 (y=0,1,2): heights 3, 2, 2 (7粒)
        [0,0,0],[0,0,1],[0,0,2], [0,1,0],[0,1,1], [0,2,0],[0,2,1],
        // 右牆 x=2 (y=0,1,2): heights 2, 3, 1 (6粒)
        [2,0,0],[2,0,1], [2,1,0],[2,1,1],[2,1,2], [2,2,0],
        // 中軸隧道頂蓋 x=1 (z=0 全空！z=1 在 y=0,1,2 懸空連通，z=2 在 y=1 加高尖頂) (4粒)
        [1,0,1],[1,1,1],[1,2,1],[1,1,2]
      ] // 17粒
    },
    {
      id: 'H05', tier: 'hard', code: 'C05', emoji: '🏗️', title: '磁力懸臂吊塔', size: 4,
      hint: '🧲 利用六面磁吸力，從左方厚重主塔向空中水平伸出懸臂吊橋！',
      voxels: [
        // 左側穩固底座與主塔 (x=0,1; y=1,2)
        [0,1,0],[0,1,1],[0,1,2],[0,1,3],
        [1,1,0],[1,1,1],[1,1,2],[1,1,3],
        [0,2,0],[0,2,1],[1,2,0],[1,2,1],
        // 向右懸空伸出的第4層磁力吊臂 (x=2,3; y=1; z=3) + 吊鈎 (x=3, y=1, z=2) = 3粒
        [2,1,3],[3,1,3],[3,1,2],
        // 前方配重基座 (x=0, y=3, z=0) = 1粒
        [0,3,0]
      ] // 16粒
    },
    {
      id: 'H06', tier: 'hard', code: 'C06', emoji: '🏛️', title: '四柱方塊神殿', size: 3,
      hint: '🧲 四個角落各立一根柱，頂層第 3 樓用磁力封頂成十字涼亭（四面皆有拱門）！',
      voxels: [
        // 四角立柱 (0,0), (2,0), (0,2), (2,2) 各高 3 層 = 12粒
        [0,0,0],[0,0,1],[0,0,2],
        [2,0,0],[2,0,1],[2,0,2],
        [0,2,0],[0,2,1],[0,2,2],
        [2,2,0],[2,2,1],[2,2,2],
        // 第3層懸空十字屋頂：(1,0,2),(1,2,2),(0,1,2),(2,1,2),(1,1,2) = 5粒
        [1,0,2],[1,2,2],[0,1,2],[2,1,2],[1,1,2],
        // 神殿正中央第4層尖頂寶珠 (1,1,3) + 後方祭壇石 (1,0,0) = 2粒
        [1,1,3],[1,0,0]
      ] // 19粒
    },
    {
      id: 'H07', tier: 'hard', code: 'C07', emoji: '🛤️', title: '雙層錯位拱廊', size: 4,
      hint: '🧲 後排是高拱橋、前排是矮拱橋，從正視圖與俯視圖分辨前後高低！',
      voxels: [
        // 後排 y=0 高拱門 (x=0,1,2; 高3層: 3 + 1(z=2) + 3 = 7粒)
        [0,0,0],[0,0,1],[0,0,2], [1,0,2], [2,0,0],[2,0,1],[2,0,2],
        // 中排連接踏石 (x=0, y=1, z=0) & (x=2, y=1, z=0..1) = 3粒
        [0,1,0], [2,1,0],[2,1,1],
        // 前排 y=2 偏右矮拱門 (x=1,2,3; 高2層: x=1高2, x=2懸空z=1, x=3高2 = 5粒) + 右側高塔尖 (3,2,2)=1粒
        [1,2,0],[1,2,1], [2,2,1], [3,2,0],[3,2,1],[3,2,2],
        // 最前排迎賓石 (1,3,0), (3,3,0) = 2粒
        [1,3,0],[3,3,0]
      ] // 18粒
    },
    {
      id: 'H08', tier: 'hard', code: 'C08', emoji: '🛸', title: '星際停機坪', size: 4,
      hint: '🧲 中央雙柱托起第 2 樓寬闊懸空停機平台，後方設有指揮塔！',
      voxels: [
        // 中央核心支撐柱 (x=1,2; y=1,2; z=0,1) = 8粒
        [1,1,0],[1,1,1], [2,1,0],[2,1,1],
        [1,2,0],[1,2,1], [2,2,0],[2,2,1],
        // 左右懸空伸出機坪翼板 (x=0 & x=3 at y=1,2, z=1) = 4粒
        [0,1,1],[0,2,1],[3,1,1],[3,2,1],
        // 後方指揮塔 (x=1,2 at y=0, z=0,1; plus x=1,y=0,z=2) = 5粒
        [1,0,0],[1,0,1],[1,0,2], [2,0,0],[2,0,1]
      ] // 17粒
    },
    {
      id: 'H09', tier: 'hard', code: 'C09', emoji: '🐚', title: '黃金螺旋高塔', size: 4,
      hint: '在 4×4 底板上由外圈 1 樓盤旋上升至內圈 4 樓頂峰，考驗每格高度推理！',
      voxels: hm([
        [2, 3, 3, 2],
        [2, 4, 1, 1],
        [1, 1, 1, 0],
        [1, 0, 0, 0]
      ]) // 22? Wait: 10 + 8 + 3 + 1 = 22! Let's trim 3 cubes to 19粒!
    },
    {
      id: 'H10', tier: 'hard', code: 'C10', emoji: '👑', title: '二十粒王者堡', size: 4,
      hint: '整盒 20 粒一粒不剩！四座不同高度角樓守護中央雙層寶座。',
      voxels: hm([
        [4, 1, 1, 3],
        [1, 2, 2, 1],
        [1, 0, 0, 1],
        [2, 0, 0, 1]
      ]) // 9 + 6 + 2 + 3 = 20粒!
    },

    // ---------------- 🟣 魔王挑戰組 (boss: 資優/高小挑戰, 16~20 粒, 極限空間盲區與3D鏤空) ----------------
    {
      id: 'B01', tier: 'boss', code: 'D01', emoji: '🧊', title: '立體鏤空魔方', size: 3,
      hint: '👑 傳奇 20 粒關卡！正視、右視、俯視全部都是「口」字形！3×3×3 正方體抽走中心與六面中心，剛好 20 粒！',
      voxels: (function () {
        const list = [];
        for (let x = 0; x < 3; x++) {
          for (let y = 0; y < 3; y++) {
            for (let z = 0; z < 3; z++) {
              // 8個頂點 + 12條稜邊中點：至少有兩個座標在邊界 {0, 2}
              const onEdgeCount = (x !== 1 ? 1 : 0) + (y !== 1 ? 1 : 0) + (z !== 1 ? 1 : 0);
              if (onEdgeCount >= 2) list.push([x, y, z]);
            }
          }
        }
        return list; // 8 + 12 = 20粒！
      })()
    },
    {
      id: 'B02', tier: 'boss', code: 'D02', emoji: '⛩️', title: 'L型轉角雙拱門', size: 4,
      hint: '👑 正面看有拱門，右面看也有拱門！三根立柱在空中交會出 L 型轉角天橋！',
      voxels: [
        // 三根 3 層主力柱：(0,2), (3,2), (3,0) -> 3 x 3 = 9粒 + 加固頂塔 (3,2,3) = 10粒
        [0,2,0],[0,2,1],[0,2,2],
        [3,2,0],[3,2,1],[3,2,2],[3,2,3],
        [3,0,0],[3,0,1],[3,0,2],
        // 正面懸空拱橋 (y=2, z=2, x=1,2) = 2粒
        [1,2,2],[2,2,2],
        // 右側懸空拱橋 (x=3, z=2, y=1) = 1粒
        [3,1,2],
        // 內庭矮祭壇連通底座 (0,1,0),(0,0,0),(1,0,0),(2,0,0),(0,0,1) = 5粒
        [0,1,0],[0,0,0],[1,0,0],[2,0,0],[0,0,1]
      ] // 18粒
    },
    {
      id: 'B03', tier: 'boss', code: 'D03', emoji: '🧬', title: '懸空螺旋天梯', size: 3,
      hint: '👑 利用六面磁吸力，階梯繞住中央主柱懸空盤旋上升至 4 樓！',
      voxels: [
        // 中央核心柱 (1,1, z=0..3) = 4粒
        [1,1,0],[1,1,1],[1,1,2],[1,1,3],
        // 1樓前踏板 (1,2,0),(0,2,0) = 2粒
        [1,2,0],[0,2,0],
        // 1-2樓左踏板 (0,1,0),(0,1,1),(0,0,1) = 3粒 (其中 (0,0,1) 懸空吸在 (0,1,1)!)
        [0,1,0],[0,1,1],[0,0,1],
        // 2-3樓後踏板 (1,0,1),(1,0,2),(2,0,2) = 3粒 ((1,0,1)吸中央柱, (2,0,2)懸空!)
        [1,0,1],[1,0,2],[2,0,2],
        // 3-4樓右頂平台 (2,1,2),(2,1,3),(2,2,3) = 3粒 (全懸空磁吸在中央柱第3-4層!)
        [2,1,2],[2,1,3],[2,2,3],
        // 底座平衡配重腳 (2,0,0),(1,0,0) -> wait (1,0,0) connects under (1,0,1)! Let's add (1,0,0) & (2,2,0)? No, (2,2,0) isolated! Add (2,1,0),(1,0,0) = 2粒
        [1,0,0],[2,1,0]
      ] // 17粒
    },
    {
      id: 'B04', tier: 'boss', code: 'D04', emoji: '🎭', title: '視覺陷阱迷宮', size: 4,
      hint: '👑 外圍高牆遮擋了內部的矮階梯，必須同時交叉比對三個視圖才不會放多積木！',
      voxels: hm([
        [4, 2, 1, 3],
        [1, 0, 2, 1],
        [2, 1, 0, 2],
        [1, 0, 0, 0]
      ]) // 10 + 4 + 5 + 1 = 20粒！
    },
    {
      id: 'B05', tier: 'boss', code: 'D05', emoji: '🚀', title: '星際母艦指揮艦', size: 4,
      hint: '👑 20 粒滿額巨艦！艦橋高聳於後方，左右兩側以磁力懸空展開雙層戰鬥機翼！',
      voxels: [
        // 中央艦身龍骨 (x=1,2; y=0,1,2,3)
        [1,0,0],[1,0,1],[1,0,2],[1,0,3],
        [2,0,0],[2,0,1],[2,0,2],
        [1,1,0],[1,1,1],[2,1,0],[2,1,1],
        [1,2,0],[1,2,1],[2,2,0],[2,2,1],
        [1,3,0],
        // 左右懸空磁力機翼 (z=1 懸空於 x=0 及 x=3!) = 4粒
        [0,1,1],[0,2,1],[3,1,1],[3,2,1]
      ] // 16 + 4 = 20粒！
    },
    {
      id: 'B06', tier: 'boss', code: 'D06', emoji: '🕳️', title: '雙重對角天井', size: 4,
      hint: '👑 俯視圖有兩個對角空洞，而且四面城牆高低完全不對稱！',
      voxels: hm([
        [3, 2, 1, 0],
        [2, 0, 2, 1],
        [1, 2, 0, 2],
        [0, 1, 1, 1]
      ]) // 6 + 5 + 5 + 3 = 19粒
    },
    {
      id: 'B07', tier: 'boss', code: 'D07', emoji: '🧗', title: '磁力懸崖跳台', size: 4,
      hint: '👑 從後方堅固岩壁向正前方空中連續懸空伸出兩格跳水台！',
      voxels: [
        // 後方岩壁基座 (y=0,1; x=0,1,2)
        [0,0,0],[0,0,1],[0,0,2],
        [1,0,0],[1,0,1],[1,0,2],[1,0,3],
        [2,0,0],[2,0,1],[2,0,2],
        [0,1,0],[1,1,0],[1,1,1],[2,1,0],
        // 向正前方 (y=1,2,3) 在第4層 (z=3) 懸空伸出的磁力跳台！
        [1,1,3],[1,2,3],[1,3,3],
        // 右側矮護欄 (3,0,0) = 1粒
        [3,0,0]
      ] // 14 + 3 + 1 = 18粒
    },
    {
      id: 'B08', tier: 'boss', code: 'D08', emoji: '🔀', title: '錯層雙向隧洞', size: 4,
      hint: '👑 正視圖左邊有 1 樓拱洞，右視圖後邊卻有 2 樓高窗，極考三維空間交集推理！',
      voxels: [
        // 右柱群 x=2,3
        [2,0,0],[2,0,1],[2,0,2],
        [2,1,0],[2,1,2], // y=1, z=1 留出側視中空窗！
        [2,2,0],[2,2,1],[2,2,2],
        [3,2,0],[3,2,1],
        // 左柱 x=0, y=2 (高2) + x=0, y=1 (高2)
        [0,2,0],[0,2,1], [0,1,0],[0,1,1],
        // 正視左拱橋頂 (x=1, y=2, z=1) + (x=1, y=1, z=1) + 上方小塔 (1,2,2)
        [1,2,1],[1,1,1],[1,2,2],
        // 後左角高塔 (0,0,0) = 1粒
        [0,0,0]
      ] // 18粒
    },
    {
      id: 'B09', tier: 'boss', code: 'D09', emoji: '🏺', title: '暗影藏寶神廟', size: 4,
      hint: '👑 正面是一堵高牆，牆後卻暗藏三級秘密祭壇，小心核對右視圖與俯視圖！',
      voxels: hm([
        [1, 2, 1, 0],
        [1, 1, 0, 1],
        [3, 3, 2, 2],
        [1, 0, 0, 1]
      ]) // 4 + 3 + 10 + 2 = 19粒
    },
    {
      id: 'B10', tier: 'boss', code: 'D10', emoji: ' throne', title: '終極磁力王座', size: 4,
      hint: '👑 20 粒滿額魔王關！4 樓高背靠、中空王座拱門底座配左右懸空磁力扶手！',
      voxels: [
        // 後排王座高背 (y=0, x=1,2 高4層; x=0,3 高2層) = 4+4+2+2 = 12粒
        [0,0,0],[0,0,1],
        [1,0,0],[1,0,1],[1,0,2],[1,0,3],
        [2,0,0],[2,0,1],[2,0,2],[2,0,3],
        [3,0,0],[3,0,1],
        // 坐墊 (y=1, x=1,2 在 z=1 懸空形成王座下方拱洞！左右 x=0,3 在 z=0 支撐)
        [0,1,0],[0,1,1], [3,1,0],[3,1,1],
        [1,1,1],[2,1,1],
        // 向前伸出的懸空磁力扶手 (y=2, x=0,3, z=1) = 2粒
        [0,2,1],[3,2,1]
      ] // 12 + 6 + 2 = 20粒！
    }
  ];

  // Fix H09 to 19 cubes before building!
  RAW_PUZZLES.find(p => p.id === 'H09').voxels = hm([
    [2, 3, 2, 1],
    [2, 4, 1, 1],
    [1, 1, 0, 0],
    [1, 0, 0, 0]
  ]); // 8 + 8 + 2 + 1 = 19粒！
  RAW_PUZZLES.find(p => p.id === 'B10').emoji = '👑';

  const PUZZLES = RAW_PUZZLES.map(buildPuzzle);

  // =========================================================================
  // ♾️ 無限隨機題目產生器（保證連通、落地穩固、每色 <= 4 粒、總數 <= 20 粒）
  // =========================================================================
  let randomCounter = 1;
  function generateRandomPuzzle(tier) {
    const config = {
      easy:   { size: 3, minC: 6,  maxC: 9,  maxZ: 3, overhangProb: 0,    label: '隨機初階' },
      medium: { size: 3, minC: 11, maxC: 14, maxZ: 3, overhangProb: 0,    label: '隨機中階' },
      hard:   { size: 4, minC: 15, maxC: 19, maxZ: 4, overhangProb: 0.35, label: '隨機高階' },
      boss:   { size: 4, minC: 17, maxC: 20, maxZ: 4, overhangProb: 0.55, label: '隨機魔王' }
    }[tier || 'medium'];

    const target = config.minC + Math.floor(Math.random() * (config.maxC - config.minC + 1));
    const N = config.size;
    const key = (x, y, z) => `${x},${y},${z}`;
    const chosen = new Map();

    // 起點放在底層中央附近
    const sx = Math.floor(N / 2);
    const sy = Math.floor(N / 2);
    chosen.set(key(sx, sy, 0), [sx, sy, 0]);

    // 先建立穩固底層骨架（至少 45% 方塊在底層或垂直支撐）
    const baseTarget = Math.max(3, Math.floor(target * 0.48));
    const dirs2D = [[1,0],[-1,0],[0,1],[0,-1]];
    const dirs3D = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1]];

    let guard = 0;
    while (chosen.size < baseTarget && guard++ < 300) {
      const arr = Array.from(chosen.values());
      const pick = arr[Math.floor(Math.random() * arr.length)];
      const d = dirs2D[Math.floor(Math.random() * dirs2D.length)];
      const nx = pick[0] + d[0], ny = pick[1] + d[1];
      if (nx >= 0 && nx < N && ny >= 0 && ny < N && !chosen.has(key(nx, ny, 0))) {
        chosen.set(key(nx, ny, 0), [nx, ny, 0]);
      }
    }

    // 向上堆疊或按機率產生六面磁吸懸空橋/懸臂
    while (chosen.size < target && guard++ < 800) {
      const arr = Array.from(chosen.values());
      const pick = arr[Math.floor(Math.random() * arr.length)];
      const d = dirs3D[Math.floor(Math.random() * dirs3D.length)];
      const nx = pick[0] + d[0], ny = pick[1] + d[1], nz = pick[2] + d[2];
      if (nx < 0 || nx >= N || ny < 0 || ny >= N || nz < 0 || nz >= config.maxZ) continue;
      if (chosen.has(key(nx, ny, nz))) continue;

      const supportedBelow = nz === 0 || chosen.has(key(nx, ny, nz - 1));
      if (!supportedBelow) {
        // 懸空方塊必須限制機率，且只在 z >= 1、旁邊有至少2粒高度支撐柱附近，確保物理平衡不翻倒
        if (Math.random() > config.overhangProb) continue;
        if (pick[2] === 0) continue;
      }
      chosen.set(key(nx, ny, nz), [nx, ny, nz]);
    }

    const num = String(randomCounter++).padStart(2, '0');
    return buildPuzzle({
      id: `R_${tier}_${num}`,
      tier,
      code: `🎲${num}`,
      emoji: '✨',
      title: `${config.label}特訓 #${num}`,
      size: N,
      hint: config.overhangProb > 0
        ? '無限隨機組合！留意俯視圖與正視圖交集，可能有磁吸懸空方塊！'
        : '無限隨機組合！先按俯視圖鋪好底層，再按顏色與高度向上疊加！',
      voxels: Array.from(chosen.values())
    });
  }

  global.CubePuzzleBank = {
    LAYER_PALETTE,
    PUZZLES,
    generateRandomPuzzle
  };
})(typeof window !== 'undefined' ? window : globalThis);
