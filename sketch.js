let platformScene; // 儲存 3D 場景實例的全域變數
let viewSize = 28; // 攝影機縮放參數 viewSize 預設值

// 3D 場景類別：負責水面、三塊方形平台、黃黑斜條紋側面、黃色欄杆橋、低多邊形樹/長椅/路燈、路人與攝影機控制
class FloatingPlatformScene { // 宣告 FloatingPlatformScene 類別
  constructor(initialViewSize = 28) { // 建構函式，接收初始 viewSize
    if (typeof THREE === 'undefined') { // 檢查 THREE 是否已載入
      throw new Error('找不到 THREE，請確認 index.html 已載入 three.min.js'); // 丟出明確提示
    } // 結束 THREE 檢查
    this.viewSize = initialViewSize; // 設定初始 viewSize
    this.minViewSize = 12; // 最小 viewSize（最近）
    this.maxViewSize = 65; // 最大 viewSize（最遠）
    this.pitchDeg = 48; // 初始俯視角度（度）
    this.minPitchDeg = 15; // 最低俯視角度 15 度
    this.maxPitchDeg = 90; // 最高俯視角度 90 度
    this.azimuthRad = Math.PI * 0.25; // 右上方斜俯視水平方位角（45 度）
    this.lookTarget = new THREE.Vector3(0, 0.4, 0); // 攝影機注視焦點
    this.isLeftMouseDown = false; // 記錄目前是否按住滑鼠左鍵
    this.hasLastMouse = false; // 記錄是否已有上一個滑鼠座標
    this.lastX = 0; // 上一個滑鼠 X 座標
    this.lastY = 0; // 上一個滑鼠 Y 座標
    this.actors = []; // 存放走路與騎腳踏車的路人陣列
    this.clock = new THREE.Clock(); // 計時器
    this.initRenderer(); // 建立渲染器與柔和陰影
    this.initSceneAndCamera(); // 建立場景與透視攝影機
    this.initLights(); // 建立光源與柔和陰影
    this.initWater(); // 建立淡藍色水面
    this.initPlatformsAndBridges(); // 建立三塊方形平台、黃黑斜條紋與黃色欄杆橋
    this.initProps(); // 建立低多邊形樹、長椅與路燈
    this.initActors(); // 建立路人與騎腳踏車者
    this.updateCameraTransform(); // 更新攝影機位置與角度
    this.bindControls(); // 綁定滑鼠旋轉、俯視角、左鍵移動與滾輪縮放
    this.render(); // 立即繪製第一幀
  } // 結束建構函式

  initRenderer() { // 初始化 WebGLRenderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); // 建立抗鋸齒渲染器
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 限制像素倍率
    this.renderer.setSize(window.innerWidth, window.innerHeight); // 設定全視窗尺寸
    this.renderer.shadowMap.enabled = true; // 啟用陰影
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 使用柔和陰影
    const dom = this.renderer.domElement; // 取得渲染畫布元素
    dom.style.position = 'fixed'; // 固定於視窗
    dom.style.top = '0'; // 頂部對齊 0
    dom.style.left = '0'; // 左側對齊 0
    dom.style.width = '100vw'; // 寬度 100% 視窗
    dom.style.height = '100vh'; // 高度 100% 視窗
    dom.style.zIndex = '1'; // 置於前景
    dom.style.display = 'block'; // 區塊顯示
    document.body.appendChild(dom); // 加入網頁 body
  } // 結束 initRenderer

  initSceneAndCamera() { // 初始化場景與透視攝影機
    this.scene = new THREE.Scene(); // 建立場景
    this.scene.background = new THREE.Color(0xdbeffe); // 淡藍色背景
    this.scene.fog = new THREE.FogExp2(0xdbeffe, 0.007); // 淡藍色霧效
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1); // 計算寬高比
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.5, 260); // 建立透視攝影機
  } // 結束 initSceneAndCamera

  initLights() { // 初始化燈光與柔和陰影
    const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x6b8e7b, 0.9); // 半球光提供環境光
    hemi.position.set(0, 30, 0); // 設定位置
    this.scene.add(hemi); // 加入場景
    const dir = new THREE.DirectionalLight(0xfff8e7, 1.5); // 方向光模擬陽光
    dir.position.set(22, 32, 18); // 右上方斜向光源
    dir.castShadow = true; // 開啟陰影投射
    dir.shadow.mapSize.set(2048, 2048); // 陰影貼圖解析度
    dir.shadow.camera.near = 5; // 近裁切面
    dir.shadow.camera.far = 95; // 遠裁切面
    const bound = 26; // 陰影範圍半徑
    dir.shadow.camera.left = -bound; // 左邊界
    dir.shadow.camera.right = bound; // 右邊界
    dir.shadow.camera.top = bound; // 上邊界
    dir.shadow.camera.bottom = -bound; // 下邊界
    dir.shadow.bias = -0.0005; // 避免陰影條紋
    dir.shadow.radius = 4; // 柔和陰影半徑
    this.scene.add(dir); // 加入場景
  } // 結束 initLights

  setViewSize(nextSize) { // 滾輪調整 viewSize
    this.viewSize = THREE.MathUtils.clamp(nextSize, this.minViewSize, this.maxViewSize); // 限制範圍
    this.updateCameraTransform(); // 更新攝影機
  } // 結束 setViewSize

  setPitchFromMouseY(clientY, viewportHeight) { // 依滑鼠上下位置設定俯視角度 90 度到 15 度
    const safeH = Math.max(viewportHeight, 1); // 避免除以 0
    const t = THREE.MathUtils.clamp(clientY / safeH, 0, 1); // 0 在最上方、1 在最下方
    this.pitchDeg = THREE.MathUtils.lerp(this.maxPitchDeg, this.minPitchDeg, t); // 90 度到 15 度
    this.updateCameraTransform(); // 更新攝影機
  } // 結束 setPitchFromMouseY

  rotateAzimuthByDelta(dx) { // 依水平位移 dx 旋轉水平視角
    this.azimuthRad -= dx * 0.009; // 左右移動旋轉方位角
    this.updateCameraTransform(); // 更新攝影機
  } // 結束 rotateAzimuthByDelta

  panCameraByDelta(dx, dy) { // 按左鍵拖曳平移攝影機與注視焦點
    const scale = this.viewSize * 0.002; // 依 viewSize 換算平移靈敏度
    const forwardXZ = new THREE.Vector3(-Math.sin(this.azimuthRad), 0, -Math.cos(this.azimuthRad)).normalize(); // 水平前進方向
    const rightXZ = new THREE.Vector3(Math.cos(this.azimuthRad), 0, -Math.sin(this.azimuthRad)).normalize(); // 水平右側方向
    this.lookTarget.addScaledVector(rightXZ, -dx * scale); // 左右平移
    this.lookTarget.addScaledVector(forwardXZ, dy * scale); // 前後平移
    this.lookTarget.x = THREE.MathUtils.clamp(this.lookTarget.x, -25, 25); // 限制 X 焦點
    this.lookTarget.z = THREE.MathUtils.clamp(this.lookTarget.z, -25, 25); // 限制 Z 焦點
    this.updateCameraTransform(); // 更新攝影機
  } // 結束 panCameraByDelta

  updateCameraTransform() { // 計算透視攝影機位置並注視目標點
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov * 0.5); // 半視角弧度
    const dist = (this.viewSize * 0.5) / Math.tan(fovRad); // 依 viewSize 算距離
    const pitchRad = THREE.MathUtils.degToRad(this.pitchDeg); // 俯視角弧度
    const cosP = Math.cos(pitchRad); // 水平分量係數
    const sinP = Math.sin(pitchRad); // 垂直分量係數
    const dir = new THREE.Vector3( // 組合俯視角與水平旋轉方位角的方向向量
      Math.sin(this.azimuthRad) * cosP, // X 分量
      sinP, // Y 分量
      Math.cos(this.azimuthRad) * cosP // Z 分量
    ).normalize(); // 單位化
    this.camera.position.copy(this.lookTarget).addScaledVector(dir, dist); // 設定攝影機位置
    this.camera.lookAt(this.lookTarget); // 面向注視點
  } // 結束 updateCameraTransform

  bindControls() { // 綁定滑鼠左右旋轉、上下俯視角（90~15度）、左鍵移動與滾輪縮放
    window.addEventListener('mousedown', (e) => { // 滑鼠按下
      if (e.button === 0) { // 左鍵
        this.isLeftMouseDown = true; // 開始左鍵拖曳
        this.lastX = e.clientX; // 記錄 X
        this.lastY = e.clientY; // 記錄 Y
        this.hasLastMouse = true; // 標記已有座標
      } // 結束左鍵判斷
    }); // 結束 mousedown
    window.addEventListener('mouseup', (e) => { // 滑鼠放開
      if (e.button === 0) { // 左鍵
        this.isLeftMouseDown = false; // 結束左鍵拖曳
      } // 結束左鍵判斷
    }); // 結束 mouseup
    window.addEventListener('mousemove', (e) => { // 滑鼠移動
      if (!this.hasLastMouse) { // 首次移動初始化
        this.lastX = e.clientX; // 記錄 X
        this.lastY = e.clientY; // 記錄 Y
        this.hasLastMouse = true; // 標記已初始化
        this.setPitchFromMouseY(e.clientY, window.innerHeight); // 設定初始俯視角
        return; // 避免首幀跳動
      } // 結束首次判斷
      const dx = e.clientX - this.lastX; // 水平位移量
      const dy = e.clientY - this.lastY; // 垂直位移量
      this.rotateAzimuthByDelta(dx); // 左右移動旋轉水平視角
      this.setPitchFromMouseY(e.clientY, window.innerHeight); // 上下移動調整 90~15 度俯視角
      if (this.isLeftMouseDown) { // 按住左鍵時平移攝影機
        this.panCameraByDelta(dx, dy); // 移動攝影機
      } // 結束左鍵判斷
      this.lastX = e.clientX; // 更新 X
      this.lastY = e.clientY; // 更新 Y
    }); // 結束 mousemove
    window.addEventListener('wheel', (e) => { // 滾輪縮放 viewSize
      e.preventDefault(); // 阻止頁面捲動
      viewSize = THREE.MathUtils.clamp(viewSize + e.deltaY * 0.02, this.minViewSize, this.maxViewSize); // 更新 viewSize
      this.setViewSize(viewSize); // 套用新 viewSize
    }, { passive: false }); // 允許 preventDefault
  } // 結束 bindControls

  createHazardStripeTexture() { // 產生黃黑斜條紋貼圖
    const c = document.createElement('canvas'); // 建立 2D canvas
    c.width = 256; // 寬度 256
    c.height = 256; // 高度 256
    const ctx = c.getContext('2d'); // 取得 2D 繪圖環境
    ctx.fillStyle = '#f4c430'; // 黃色底色
    ctx.fillRect(0, 0, 256, 256); // 填滿底色
    ctx.fillStyle = '#1f2428'; // 黑色條紋
    const w = 32; // 條紋寬度
    for (let i = -256; i < 512; i += w * 2) { // 繪製斜條紋
      ctx.beginPath(); // 開始路徑
      ctx.moveTo(i, 0); // 左上
      ctx.lineTo(i + w, 0); // 右上
      ctx.lineTo(i + w - 256, 256); // 右下
      ctx.lineTo(i - 256, 256); // 左下
      ctx.closePath(); // 封閉路徑
      ctx.fill(); // 填滿黑色
    } // 結束迴圈
    const tex = new THREE.CanvasTexture(c); // 轉為 Three.js 貼圖
    tex.wrapS = THREE.RepeatWrapping; // 水平重複
    tex.wrapT = THREE.RepeatWrapping; // 垂直重複
    tex.repeat.set(3, 1); // 重複次數
    return tex; // 回傳貼圖
  } // 結束 createHazardStripeTexture

  initWater() { // 建立淡藍色水面
    const geo = new THREE.PlaneGeometry(180, 180, 32, 32); // 水面平面
    geo.rotateX(-Math.PI / 2); // 轉為水平
    const mat = new THREE.MeshStandardMaterial({ color: 0x7cc6fe, roughness: 0.25, metalness: 0.1 }); // 淡藍色材質
    this.waterMesh = new THREE.Mesh(geo, mat); // 建立網格
    this.waterMesh.position.y = -0.35; // 高度設定
    this.waterMesh.receiveShadow = true; // 接收陰影
    this.scene.add(this.waterMesh); // 加入場景
  } // 結束 initWater

  initPlatformsAndBridges() { // 建立三塊方形平台與黃色欄杆橋
    this.platformsGroup = new THREE.Group(); // 平台與橋群組
    this.scene.add(this.platformsGroup); // 加入場景
    const stripeTex = this.createHazardStripeTexture(); // 黃黑斜條紋貼圖
    const topMat = new THREE.MeshStandardMaterial({ color: 0x8fd18b, roughness: 0.85 }); // 草綠頂面材質
    const sideMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.6 }); // 黃黑斜條紋側面材質
    const platforms = [ // 三塊方形平台位置與大小
      { x: -8.5, z: 1.5, size: 8.5, h: 1.2 }, // 左平台
      { x: 8.5, z: -1.0, size: 8.5, h: 1.2 }, // 右平台
      { x: 0.0, z: -9.5, size: 8.0, h: 1.2 } // 上方平台
    ]; // 結束平台陣列
    platforms.forEach((p) => { // 逐一建立方形平台
      const geo = new THREE.BoxGeometry(p.size, p.h, p.size); // 立方體幾何體
      const mats = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]; // 側面黃黑斜條紋、頂面草綠
      const mesh = new THREE.Mesh(geo, mats); // 建立平台網格
      mesh.position.set(p.x, p.h * 0.5 - 0.35, p.z); // 設定位置
      mesh.castShadow = true; // 投射陰影
      mesh.receiveShadow = true; // 接收陰影
      this.platformsGroup.add(mesh); // 加入群組
    }); // 結束平台建立
    this.createBridge(new THREE.Vector3(-4.25, 0.25, 1.5), new THREE.Vector3(4.25, 0.25, -1.0), 2.4); // 左-右橋
    this.createBridge(new THREE.Vector3(-5.2, 0.25, -1.8), new THREE.Vector3(-2.5, 0.25, -6.0), 2.2); // 左-上橋
    this.createBridge(new THREE.Vector3(5.2, 0.25, -3.5), new THREE.Vector3(2.5, 0.25, -6.0), 2.2); // 右-上橋
  } // 結束 initPlatformsAndBridges

  createBridge(startPt, endPt, width) { // 建立橋面與黃色欄杆
    const g = new THREE.Group(); // 橋群組
    const delta = new THREE.Vector3().subVectors(endPt, startPt); // 起終點向量
    const len = delta.length(); // 橋長
    const mid = new THREE.Vector3().addVectors(startPt, endPt).multiplyScalar(0.5); // 中點
    const rotY = Math.atan2(delta.x, delta.z); // 旋轉角
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.75 }); // 橋面材質
    const railMat = new THREE.MeshStandardMaterial({ color: 0xffd12e, roughness: 0.45 }); // 黃色欄杆材質
    const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, len), deckMat); // 橋面方塊
    deck.position.y = -0.05; // 微調高度
    deck.castShadow = true; // 投射陰影
    deck.receiveShadow = true; // 接收陰影
    g.add(deck); // 加入橋面
    const postCount = Math.max(2, Math.floor(len / 1.4) + 1); // 欄杆柱數量
    const postGeo = new THREE.BoxGeometry(0.14, 0.75, 0.14); // 欄杆柱方塊
    const railGeo = new THREE.BoxGeometry(0.14, 0.12, len); // 頂部橫桿方塊
    [-width * 0.5 + 0.12, width * 0.5 - 0.12].forEach((sx) => { // 左右兩側欄杆
      for (let i = 0; i < postCount; i++) { // 放置立柱
        const t = postCount === 1 ? 0.5 : i / (postCount - 1); // 插值
        const zLoc = THREE.MathUtils.lerp(-len * 0.5 + 0.15, len * 0.5 - 0.15, t); // 本地 Z
        const post = new THREE.Mesh(postGeo, railMat); // 建立立柱
        post.position.set(sx, 0.38, zLoc); // 位置
        post.castShadow = true; // 投射陰影
        post.receiveShadow = true; // 接收陰影
        g.add(post); // 加入立柱
      } // 結束立柱迴圈
      const rail = new THREE.Mesh(railGeo, railMat); // 建立頂桿
      rail.position.set(sx, 0.72, 0); // 位置
      rail.castShadow = true; // 投射陰影
      rail.receiveShadow = true; // 接收陰影
      g.add(rail); // 加入頂桿
    }); // 結束兩側欄杆
    g.position.copy(mid); // 移動至中點
    g.rotation.y = rotY; // 轉向
    this.platformsGroup.add(g); // 加入場景群組
  } // 結束 createBridge

  createLowPolyTree(x, y, z, palette = 'green') { // 圓柱樹幹 + 三顆大小不同的綠/紫多面體球
    const g = new THREE.Group(); // 樹群組
    const trunkH = 1.35; // 樹幹高
    const trunk = new THREE.Mesh( // 圓柱樹幹
      new THREE.CylinderGeometry(0.16, 0.24, trunkH, 7), // 低多邊形圓柱
      new THREE.MeshStandardMaterial({ color: 0x7c5336, roughness: 0.9 }) // 樹幹材質
    ); // 結束樹幹
    trunk.position.y = trunkH * 0.5; // 對齊底部
    trunk.castShadow = true; // 投射陰影
    trunk.receiveShadow = true; // 接收陰影
    g.add(trunk); // 加入樹幹
    const cols = palette === 'purple' ? [0x9b6dff, 0xb58cff, 0x7e4ce6] : [0x4ca65c, 0x67c273, 0x3b8c4a]; // 綠或紫多面體球色票
    const spheres = [ // 三顆大小不同的多面體球
      { r: 0.95, x: 0.0, y: 1.75, z: 0.0, c: cols[0] }, // 大球
      { r: 0.68, x: 0.62, y: 1.45, z: 0.28, c: cols[1] }, // 中球
      { r: 0.52, x: -0.55, y: 1.38, z: -0.25, c: cols[2] } // 小球
    ]; // 結束球體規格
    spheres.forEach((s) => { // 建立三顆多面體球
      const m = new THREE.Mesh( // 多面體球網格
        new THREE.IcosahedronGeometry(s.r, 0), // 低多邊形球體
        new THREE.MeshStandardMaterial({ color: s.c, roughness: 0.75, flatShading: true }) // 平面著色材質
      ); // 結束網格
      m.position.set(s.x, s.y, s.z); // 位置
      m.rotation.set(s.x * 0.8, s.y * 0.6, s.z * 0.5); // 旋轉角度
      m.castShadow = true; // 投射陰影
      m.receiveShadow = true; // 接收陰影
      g.add(m); // 加入樹群組
    }); // 結束迴圈
    g.position.set(x, y, z); // 放置於平台
    this.scene.add(g); // 加入場景
  } // 結束 createLowPolyTree

  createBench(x, y, z, rotY = 0) { // 方塊 + 圓柱拼出長椅
    const g = new THREE.Group(); // 長椅群組
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xe09f5a, roughness: 0.75 }); // 木頭材質
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x3a404a, roughness: 0.6 }); // 支架材質
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 0.62), woodMat); // 坐墊方塊
    seat.position.set(0, 0.48, 0); // 坐墊高度
    seat.castShadow = true; // 投射陰影
    seat.receiveShadow = true; // 接收陰影
    g.add(seat); // 加入坐墊
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 0.12), woodMat); // 椅背方塊
    back.position.set(0, 0.76, -0.24); // 椅背位置
    back.rotation.x = -0.18; // 微傾
    back.castShadow = true; // 投射陰影
    back.receiveShadow = true; // 接收陰影
    g.add(back); // 加入椅背
    [-0.72, 0.72].forEach((lx) => { // 左右兩側
      [-0.22, 0.22].forEach((lz) => { // 四支圓柱椅腳
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.48, 8), metalMat); // 圓柱椅腳
        leg.position.set(lx, 0.24, lz); // 位置
        leg.castShadow = true; // 投射陰影
        g.add(leg); // 加入椅腳
      }); // 結束椅腳迴圈
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.64), metalMat); // 扶手方塊
      arm.position.set(lx, 0.68, 0); // 高度
      arm.castShadow = true; // 投射陰影
      g.add(arm); // 加入扶手
    }); // 結束兩側迴圈
    g.position.set(x, y, z); // 放置位置
    g.rotation.y = rotY; // 旋轉朝向
    this.scene.add(g); // 加入場景
  } // 結束 createBench

  createStreetLamp(x, y, z) { // 圓柱 + 球 + 方塊拼出路燈
    const g = new THREE.Group(); // 路燈群組
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2f3640, roughness: 0.5, metalness: 0.4 }); // 燈柱材質
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.22, 8), poleMat); // 圓柱燈座
    base.position.y = 0.11; // 高度
    base.castShadow = true; // 投射陰影
    g.add(base); // 加入燈座
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.7, 8), poleMat); // 圓柱燈桿
    pole.position.y = 1.45; // 高度
    pole.castShadow = true; // 投射陰影
    g.add(pole); // 加入燈桿
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.08), poleMat); // 方塊燈臂
    arm.position.set(0.26, 2.78, 0); // 位置
    arm.castShadow = true; // 投射陰影
    g.add(arm); // 加入燈臂
    const bulb = new THREE.Mesh( // 球體燈泡
      new THREE.SphereGeometry(0.2, 10, 8), // 球體幾何體
      new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffd166, emissiveIntensity: 0.85, roughness: 0.2 }) // 發光材質
    ); // 結束燈泡
    bulb.position.set(0.54, 2.66, 0); // 位置
    bulb.castShadow = true; // 投射陰影
    g.add(bulb); // 加入燈泡
    g.position.set(x, y, z); // 放置位置
    this.scene.add(g); // 加入場景
  } // 結束 createStreetLamp

  initProps() { // 在三塊方形平台上擺放樹、長椅與路燈
    const topY = 0.25; // 平台頂面高度
    this.createLowPolyTree(-10.5, topY, 3.5, 'green'); // 左平台綠樹
    this.createLowPolyTree(-6.5, topY, 3.8, 'purple'); // 左平台紫樹
    this.createLowPolyTree(-10.8, topY, -1.0, 'green'); // 左平台綠樹
    this.createLowPolyTree(10.5, topY, 1.2, 'purple'); // 右平台紫樹
    this.createLowPolyTree(7.2, topY, -3.2, 'green'); // 右平台綠樹
    this.createLowPolyTree(10.2, topY, -3.6, 'green'); // 右平台綠樹
    this.createLowPolyTree(-2.2, topY, -11.5, 'purple'); // 上平台紫樹
    this.createLowPolyTree(2.4, topY, -11.2, 'green'); // 上平台綠樹
    this.createLowPolyTree(0.0, topY, -12.2, 'green'); // 上平台綠樹
    this.createBench(-8.2, topY, -0.5, Math.PI * 0.25); // 左平台長椅
    this.createBench(8.0, topY, 1.8, -Math.PI * 0.35); // 右平台長椅
    this.createBench(0.0, topY, -7.2, 0); // 上平台長椅
    this.createStreetLamp(-6.2, topY, 0.2); // 左平台路燈
    this.createStreetLamp(6.2, topY, -2.2); // 右平台路燈
    this.createStreetLamp(1.6, topY, -8.2); // 上平台路燈
  } // 結束 initProps

  createActorMesh(isCyclist, shirtColor, pantsColor) { // 建立走路或騎腳踏車的路人模型
    const root = new THREE.Group(); // 總群組
    const bodyGroup = new THREE.Group(); // 身體群組
    root.add(bodyGroup); // 加入總群組
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xffdbac, roughness: 0.7 }); // 膚色
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 }); // 上衣
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.75 }); // 褲子
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.55, 0.24), shirtMat); // 方塊軀幹
    torso.position.y = isCyclist ? 0.98 : 0.88; // 高度
    torso.castShadow = true; // 投射陰影
    bodyGroup.add(torso); // 加入軀幹
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), skinMat); // 球體頭部
    head.position.y = isCyclist ? 1.45 : 1.35; // 高度
    head.castShadow = true; // 投射陰影
    bodyGroup.add(head); // 加入頭部
    const legGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.52, 7); // 圓柱腿部
    const leftLeg = new THREE.Mesh(legGeo, pantsMat); // 左腿
    leftLeg.position.set(-0.1, isCyclist ? 0.62 : 0.42, 0); // 位置
    leftLeg.castShadow = true; // 投射陰影
    bodyGroup.add(leftLeg); // 加入左腿
    const rightLeg = new THREE.Mesh(legGeo, pantsMat); // 右腿
    rightLeg.position.set(0.1, isCyclist ? 0.62 : 0.42, 0); // 位置
    rightLeg.castShadow = true; // 投射陰影
    bodyGroup.add(rightLeg); // 加入右腿
    let frontWheel = null; // 前輪
    let rearWheel = null; // 後輪
    if (isCyclist) { // 騎腳踏車者加上輪胎與車架
      const bikeMat = new THREE.MeshStandardMaterial({ color: 0x2b59c3, roughness: 0.45 }); // 車架材質
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.85 }); // 輪胎材質
      const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12); // 圓柱輪胎
      wheelGeo.rotateZ(Math.PI / 2); // 轉向輪面
      rearWheel = new THREE.Mesh(wheelGeo, tireMat); // 後輪
      rearWheel.position.set(0, 0.32, -0.45); // 位置
      rearWheel.castShadow = true; // 投射陰影
      root.add(rearWheel); // 加入後輪
      frontWheel = new THREE.Mesh(wheelGeo, tireMat); // 前輪
      frontWheel.position.set(0, 0.32, 0.45); // 位置
      frontWheel.castShadow = true; // 投射陰影
      root.add(frontWheel); // 加入前輪
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.95), bikeMat); // 車身方塊
      frame.position.set(0, 0.5, 0); // 高度
      frame.castShadow = true; // 投射陰影
      root.add(frame); // 加入車身
    } // 結束腳踏車零件
    return { root, bodyGroup, leftLeg, rightLeg, frontWheel, rearWheel }; // 回傳部位
  } // 結束 createActorMesh

  initActors() { // 建立多位走路與騎腳踏車的路人，各自從一點移動到另一點
    const topY = 0.25; // 基準高度
    const configs = [ // 路線設定
      { isCyclist: true, speed: 3.4, shirt: 0xff6b6b, pants: 0x2d3436, points: [new THREE.Vector3(-8.5, topY, 1.5), new THREE.Vector3(0, topY, 0.25), new THREE.Vector3(8.5, topY, -1.0)] }, // 騎車路人 1
      { isCyclist: true, speed: 3.0, shirt: 0x4ecdc4, pants: 0x3b4252, points: [new THREE.Vector3(0, topY, -9.5), new THREE.Vector3(3.8, topY, -4.75), new THREE.Vector3(8.5, topY, -1.0)] }, // 騎車路人 2
      { isCyclist: false, speed: 1.5, shirt: 0xffbe0b, pants: 0x264653, points: [new THREE.Vector3(-9.2, topY, 2.2), new THREE.Vector3(-3.8, topY, -3.9), new THREE.Vector3(0, topY, -9.5)] }, // 走路路人 1
      { isCyclist: false, speed: 1.35, shirt: 0x8338ec, pants: 0x1d3557, points: [new THREE.Vector3(6.8, topY, -0.5), new THREE.Vector3(0, topY, 0.25), new THREE.Vector3(-6.8, topY, 1.1)] } // 走路路人 2
    ]; // 結束設定
    configs.forEach((cfg) => { // 逐一建立角色
      const parts = this.createActorMesh(cfg.isCyclist, cfg.shirt, cfg.pants); // 建立模型
      parts.root.position.copy(cfg.points[0]); // 放於起點
      this.scene.add(parts.root); // 加入場景
      this.actors.push({ ...cfg, parts, targetIndex: 1, direction: 1, phase: Math.random() * Math.PI * 2 }); // 加入更新清單
    }); // 結束迴圈
  } // 結束 initActors

  update(delta) { // 更新水面與路人移動動畫
    const t = this.clock.getElapsedTime(); // 累積時間
    this.waterMesh.position.y = -0.35 + Math.sin(t * 1.6) * 0.04; // 水面微動
    this.actors.forEach((a) => { // 更新每位路人
      const target = a.points[a.targetIndex]; // 目標點
      const pos = a.parts.root.position; // 目前位置
      const toTarget = new THREE.Vector3().subVectors(target, pos); // 位移向量
      const dist = toTarget.length(); // 距離
      const step = a.speed * delta; // 本幀步長
      if (dist <= step || dist < 0.02) { // 到達目標點
        pos.copy(target); // 對齊目標
        if (a.targetIndex === a.points.length - 1) a.direction = -1; // 折返
        else if (a.targetIndex === 0) a.direction = 1; // 前進
        a.targetIndex += a.direction; // 下一目標索引
      } else { // 向目標移動
        toTarget.normalize(); // 單位向量
        pos.addScaledVector(toTarget, step); // 移動
        a.parts.root.rotation.y = Math.atan2(toTarget.x, toTarget.z); // 面向前進方向
      } // 結束判斷
      a.phase += delta * (a.isCyclist ? 10 : 7); // 步態相位
      const swing = Math.sin(a.phase) * (a.isCyclist ? 0.35 : 0.55); // 腿部擺動
      a.parts.leftLeg.rotation.x = swing; // 左腿擺動
      a.parts.rightLeg.rotation.x = -swing; // 右腿擺動
      a.parts.bodyGroup.position.y = Math.abs(Math.cos(a.phase)) * (a.isCyclist ? 0.03 : 0.05); // 上下起伏
      if (a.isCyclist && a.parts.frontWheel && a.parts.rearWheel) { // 轉動車輪
        const spin = a.speed * delta * 3.1; // 轉動角度
        a.parts.frontWheel.rotation.x += spin; // 前輪
        a.parts.rearWheel.rotation.x += spin; // 後輪
      } // 結束車輪轉動
    }); // 結束路人迴圈
  } // 結束 update

  render() { // 渲染一幀
    const delta = Math.min(this.clock.getDelta(), 0.05); // 限制最大時間差
    this.update(delta); // 更新動畫
    this.renderer.render(this.scene, this.camera); // 繪製 3D 畫面
  } // 結束 render

  resize(w, h) { // 視窗大小改變時更新
    const safeH = Math.max(h, 1); // 避免除以 0
    this.camera.aspect = w / safeH; // 更新寬高比
    this.camera.updateProjectionMatrix(); // 更新投影矩陣
    this.renderer.setSize(w, safeH); // 更新渲染器大小
  } // 結束 resize
} // 結束 FloatingPlatformScene

function showError(msg) { // 在畫面上顯示錯誤訊息
  const div = document.createElement('div'); // 建立提示元素
  div.textContent = '錯誤：' + msg; // 顯示錯誤文字
  div.style.cssText = 'position:fixed;top:12px;left:12px;z-index:9999;background:#ffe3e3;color:#8a1c1c;padding:10px 14px;border-radius:8px;font-family:sans-serif;'; // 設定樣式
  document.body.appendChild(div); // 加入 body
} // 結束 showError

function setup() { // p5.js 初始化
  const c = createCanvas(10, 10); // 建立 p5 畫布
  c.hide(); // 隱藏 p5 2D 畫布
  try { // 嘗試建立 3D 場景
    platformScene = new FloatingPlatformScene(viewSize); // 初始化場景
  } catch (err) { // 捕捉錯誤
    console.error(err); // 輸出到 console
    showError(err.message || String(err)); // 顯示在畫面上
  } // 結束 try-catch
} // 結束 setup

function draw() { // p5.js 主迴圈
  if (platformScene) { // 場景存在時
    platformScene.render(); // 持續渲染 3D 場景
  } // 結束判斷
} // 結束 draw

function windowResized() { // 視窗縮放事件
  if (platformScene) { // 場景存在時
    platformScene.resize(windowWidth, windowHeight); // 同步調整大小
  } // 結束判斷
} // 結束 windowResized