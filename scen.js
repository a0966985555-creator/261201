// 定義 3D 場景管理類別，封裝 Three.js 渲染、物件建立、旋轉與動畫更新
class FloatingPlatformScene { // 宣告 FloatingPlatformScene 類別
  // 建構函式，接收初始 viewSize 縮放值
  constructor(initialViewSize = 28) { // 定義 constructor 並設定預設 viewSize 為 28
    if (typeof THREE === 'undefined') { // 檢查全域 THREE 是否成功載入
      throw new Error('找不到 THREE，請確認 index.html 已載入 three.min.js'); // 若未載入則丟出明確錯誤
    } // 結束 THREE 檢查
    this.viewSize = initialViewSize; // 儲存目前的視景縮放參數 viewSize
    this.minViewSize = 12; // 設定滾輪縮放的最小 viewSize 上限（最近）
    this.maxViewSize = 65; // 設定滾輪縮放的最大 viewSize 下限（最遠）
    this.pitchDeg = 48; // 設定初始俯視角度（度），介於 15 到 90 度之間
    this.minPitchDeg = 15; // 設定最低俯視角度為 15 度
    this.maxPitchDeg = 90; // 設定最高俯視角度為 90 度
    this.azimuthRad = Math.PI * 0.25; // 設定初始水平旋轉方位角（45 度，右上方斜俯視）
    this.lookTarget = new THREE.Vector3(0, 0.4, 0); // 設定攝影機注視的場景中心點
    this.actors = []; // 建立陣列以存放所有走路與騎腳踏車的路人角色
    this.clock = new THREE.Clock(); // 建立 Three.js 時鐘以計算每幀經過的時間差 delta
    this.initRenderer(); // 初始化 WebGL 渲染器與柔和陰影設定
    this.initSceneAndCamera(); // 初始化場景、背景色、霧效與透視攝影機
    this.initLights(); // 初始化環境光、半球光與具備陰影的方向光
    this.initWater(); // 建立淡藍色水面網格
    this.initPlatformsAndBridges(); // 建立三塊方形平台、黃黑斜條紋側面與黃色欄杆橋
    this.initProps(); // 在平台上擺放低多邊形樹、長椅與路燈
    this.initActors(); // 建立可從一點移動到另一點的行人與騎腳踏車路人
    this.updateCameraTransform(); // 依據初始參數更新攝影機位置與朝向
    this.render(); // 立即渲染第一幀畫面確保畫面立刻出現
  } // 結束建構函式

  // 初始化 WebGLRenderer 與柔和陰影
  initRenderer() { // 定義 initRenderer 方法
    this.renderer = new THREE.WebGLRenderer({ // 建立 Three.js WebGLRenderer 實例
      antialias: true, // 開啟反鋸齒讓邊緣更平滑
      alpha: false // 關閉透明背景，使用場景背景色
    }); // 結束 WebGLRenderer 設定
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 限制最高像素倍率以兼顧清晰度與效能
    this.renderer.setSize(window.innerWidth, window.innerHeight); // 設定渲染器尺寸為全視窗大小
    this.renderer.shadowMap.enabled = true; // 啟用陰影貼圖系統
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 使用柔和陰影演算法 PCFSoftShadowMap
    const dom = this.renderer.domElement; // 取得渲染畫布 DOM 元素
    dom.style.position = 'fixed'; // 固定畫布於視窗
    dom.style.top = '0'; // 設定頂部對齊 0
    dom.style.left = '0'; // 設定左側對齊 0
    dom.style.width = '100vw'; // 設定寬度佔滿視窗
    dom.style.height = '100vh'; // 設定高度佔滿視窗
    dom.style.zIndex = '1'; // 設定圖層順序
    dom.style.display = 'block'; // 設定為區塊顯示
    document.body.appendChild(dom); // 將 Three.js 畫布加入網頁 body 中
  } // 結束 initRenderer

  // 初始化 Scene 與右上方斜俯視 PerspectiveCamera
  initSceneAndCamera() { // 定義 initSceneAndCamera 方法
    this.scene = new THREE.Scene(); // 建立 Three.js 場景物件
    this.scene.background = new THREE.Color(0xdbeffe); // 設定柔和的天空淡藍色背景
    this.scene.fog = new THREE.FogExp2(0xdbeffe, 0.008); // 加入淡藍色指數霧效增加景深層次
    const aspect = window.innerWidth / Math.max(window.innerHeight, 1); // 計算螢幕寬高比
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.5, 250); // 建立視角 42 度的透視攝影機
  } // 結束 initSceneAndCamera

  // 初始化光源並設定柔和陰影投射範圍
  initLights() { // 定義 initLights 方法
    const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x6b8e7b, 0.85); // 建立天光與地面反光的半球光
    hemiLight.position.set(0, 30, 0); // 設定半球光位置於上方
    this.scene.add(hemiLight); // 將半球光加入場景
    const dirLight = new THREE.DirectionalLight(0xfff8e7, 1.55); // 建立暖白色主方向光模擬陽光
    dirLight.position.set(22, 30, 18); // 將主光源放在右上方斜向照射場景
    dirLight.castShadow = true; // 開啟方向光的陰影投射功能
    dirLight.shadow.mapSize.width = 2048; // 設定陰影貼圖寬度為 2048 提升柔和陰影精細度
    dirLight.shadow.mapSize.height = 2048; // 設定陰影貼圖高度為 2048
    dirLight.shadow.camera.near = 5; // 設定陰影攝影機近裁切面
    dirLight.shadow.camera.far = 90; // 設定陰影攝影機遠裁切面
    const d = 26; // 設定陰影正交投影半寬高範圍
    dirLight.shadow.camera.left = -d; // 設定陰影投射左邊界
    dirLight.shadow.camera.right = d; // 設定陰影投射右邊界
    dirLight.shadow.camera.top = d; // 設定陰影投射上邊界
    dirLight.shadow.camera.bottom = -d; // 設定陰影投射下邊界
    dirLight.shadow.bias = -0.0005; // 微調陰影偏差值避免自我陰影條紋瑕疵
    dirLight.shadow.radius = 4; // 增加陰影模糊半徑使邊緣更柔和
    this.scene.add(dirLight); // 將方向光加入場景
  } // 結束 initLights

  // 依據滾輪調整的 viewSize 更新透視攝影機距離
  setViewSize(newSize) { // 定義 setViewSize 方法接收新的縮放數值
    this.viewSize = THREE.MathUtils.clamp(newSize, this.minViewSize, this.maxViewSize); // 將數值限制在允許的縮放區間內
    this.updateCameraTransform(); // 立即更新攝影機位置
  } // 結束 setViewSize

  // 依據滑鼠上下位置（0 到 viewportHeight）更新俯視角度（90 度到 15 度）
  setPitchFromMouseY(mouseY, viewportHeight) { // 定義 setPitchFromMouseY 方法
    const safeH = Math.max(viewportHeight, 1); // 確保視窗高度大於 0
    const normalizedY = THREE.MathUtils.clamp(mouseY / safeH, 0, 1); // 將滑鼠 Y 座標正規化為 0（頂部）到 1（底部）
    this.pitchDeg = THREE.MathUtils.lerp(this.maxPitchDeg, this.minPitchDeg, normalizedY); // 頂部為 90 度、底部為 15 度線性插值
    this.updateCameraTransform(); // 立即更新攝影機俯視位置
  } // 結束 setPitchFromMouseY

  // 依據水平位移 dx 旋轉攝影機繞注視點的方位角
  rotateAzimuthByDelta(dx) { // 定義 rotateAzimuthByDelta 方法
    this.azimuthRad -= dx * 0.008; // 水平移動滑鼠時平滑旋轉方位角
    this.updateCameraTransform(); // 立即更新攝影機旋轉位置
  } // 結束 rotateAzimuthByDelta

  // 按住滑鼠左鍵拖曳時平移攝影機與注視焦點
  panCameraByDelta(dx, dy) { // 定義 panCameraByDelta 方法接收滑鼠位移差 dx, dy
    const panScale = this.viewSize * 0.0018; // 依目前 viewSize 換算合理的平移靈敏度
    const forwardXZ = new THREE.Vector3( // 計算攝影機在水平面上的前進方向向量
      -Math.sin(this.azimuthRad), // 水平 X 分量
      0, // 保持在水平 XZ 平面平移
      -Math.cos(this.azimuthRad) // 水平 Z 分量
    ).normalize(); // 單位化水平前進向量
    const rightXZ = new THREE.Vector3( // 計算攝影機在水平面上的右側向量
      Math.cos(this.azimuthRad), // 水平 X 分量
      0, // 保持在水平 XZ 平面平移
      -Math.sin(this.azimuthRad) // 水平 Z 分量
    ).normalize(); // 單位化水平右側向量
    const moveVec = new THREE.Vector3(); // 建立總平移向量
    moveVec.addScaledVector(rightXZ, -dx * panScale); // 滑鼠往右拖曳時將視野往左推
    moveVec.addScaledVector(forwardXZ, dy * panScale); // 滑鼠往下拖曳時將視野往後推
    this.lookTarget.add(moveVec); // 更新攝影機注視焦點位置
    this.lookTarget.x = THREE.MathUtils.clamp(this.lookTarget.x, -25, 25); // 限制焦點 X 範圍
    this.lookTarget.z = THREE.MathUtils.clamp(this.lookTarget.z, -25, 25); // 限制焦點 Z 範圍
    this.updateCameraTransform(); // 同步更新攝影機實際座標
  } // 結束 panCameraByDelta

  // 根據 viewSize、pitchDeg 與 azimuthRad 計算透視攝影機座標與朝向
  updateCameraTransform() { // 定義 updateCameraTransform 方法
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov * 0.5); // 將半視角角度轉為弧度
    const distance = (this.viewSize * 0.5) / Math.tan(fovRad); // 依 viewSize 換算對應的攝影機距離
    const pitchRad = THREE.MathUtils.degToRad(this.pitchDeg); // 將俯視角度轉為弧度
    const cosPitch = Math.cos(pitchRad); // 計算俯視角的水平投影係數
    const sinPitch = Math.sin(pitchRad); // 計算俯視角的垂直高度係數
    const dir = new THREE.Vector3( // 組合出具有俯視角與水平旋轉方位角的單位方向向量
      Math.sin(this.azimuthRad) * cosPitch, // 水平旋轉 X 分量
      sinPitch, // 垂直高度 Y 分量（90 度時為 1、15 度時約為 0.2588）
      Math.cos(this.azimuthRad) * cosPitch // 水平旋轉 Z 分量
    ).normalize(); // 確保方向向量長度為 1
    const camPos = this.lookTarget.clone().addScaledVector(dir, distance); // 以注視點為中心加上方向乘以距離
    this.camera.position.copy(camPos); // 套用新的攝影機位置
    this.camera.lookAt(this.lookTarget); // 讓攝影機始終對準 lookTarget
  } // 結束 updateCameraTransform

  // 動態產生黃黑斜條紋 CanvasTexture 供平台側面使用
  createHazardStripeTexture() { // 定義 createHazardStripeTexture 方法
    const texCanvas = document.createElement('canvas'); // 建立記憶體中的 2D canvas 元素
    texCanvas.width = 256; // 設定貼圖寬度為 256 像素
    texCanvas.height = 256; // 設定貼圖高度為 256 像素
    const ctx = texCanvas.getContext('2d'); // 取得 2D 繪圖上下文
    ctx.fillStyle = '#f4c430'; // 設定底色為醒目的警告黃色
    ctx.fillRect(0, 0, texCanvas.width, texCanvas.height); // 填滿整個黃色背景
    ctx.fillStyle = '#1f2428'; // 設定斜條紋顏色為深炭黑色
    const stripeWidth = 32; // 設定單一斜條紋寬度
    for (let i = -texCanvas.height; i < texCanvas.width + texCanvas.height; i += stripeWidth * 2) { // 迴圈繪製等距斜條紋
      ctx.beginPath(); // 開始繪製多邊形路徑
      ctx.moveTo(i, 0); // 左上起點
      ctx.lineTo(i + stripeWidth, 0); // 右上頂點
      ctx.lineTo(i + stripeWidth - texCanvas.height, texCanvas.height); // 右下頂點
      ctx.lineTo(i - texCanvas.height, texCanvas.height); // 左下頂點
      ctx.closePath(); // 封閉斜條紋路徑
      ctx.fill(); // 填滿黑色斜條紋
    } // 結束斜條紋繪製迴圈
    const texture = new THREE.CanvasTexture(texCanvas); // 將 2D canvas 轉換為 Three.js 貼圖
    texture.wrapS = THREE.RepeatWrapping; // 設定水平方向重複平鋪
    texture.wrapT = THREE.RepeatWrapping; // 設定垂直方向重複平鋪
    texture.repeat.set(3, 1); // 設定水平重複 3 次、垂直 1 次讓斜條紋比例勻稱
    return texture; // 回傳產生的黃黑斜條紋貼圖
  } // 結束 createHazardStripeTexture

  // 建立淡藍色水面
  initWater() { // 定義 initWater 方法
    const waterGeo = new THREE.PlaneGeometry(160, 160, 48, 48); // 建立大型水面平面幾何體並保留分段方便微動
    waterGeo.rotateX(-Math.PI / 2); // 將平面旋轉為水平面
    const waterMat = new THREE.MeshStandardMaterial({ // 建立水面標準材質
      color: 0x7cc6fe, // 設定淡藍色水面主色
      roughness: 0.25, // 設定較低粗糙度呈現微光澤
      metalness: 0.1, // 設定些微金屬感
      transparent: true, // 開啟透明度支援
      opacity: 0.92 // 設定水面透明度為 0.92 保留柔和感
    }); // 結束水面材質設定
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat); // 建立水面網格物件
    this.waterMesh.position.y = -0.35; // 將水面放在平台底部下方一點的位置
    this.waterMesh.receiveShadow = true; // 允許水面接收其他物件的柔和陰影
    this.scene.add(this.waterMesh); // 將水面加入場景
  } // 結束 initWater

  // 建立三塊方形平台與連接橋樑
  initPlatformsAndBridges() { // 定義 initPlatformsAndBridges 方法
    this.platformsGroup = new THREE.Group(); // 建立群組管理所有平台與橋樑
    this.scene.add(this.platformsGroup); // 將群組加入場景
    const stripeTex = this.createHazardStripeTexture(); // 取得黃黑斜條紋貼圖
    const topMat = new THREE.MeshStandardMaterial({ // 建立平台頂面草地/步道材質
      color: 0x8fd18b, // 設定柔和草綠頂面顏色
      roughness: 0.85, // 設定高粗糙度呈現自然霧面感
      metalness: 0.02 // 設定極低金屬度
    }); // 結束頂面材質設定
    const sideMat = new THREE.MeshStandardMaterial({ // 建立平台側面黃黑斜條紋材質
      map: stripeTex, // 套用黃黑斜條紋貼圖
      roughness: 0.6, // 設定中等粗糙度
      metalness: 0.05 // 設定低金屬度
    }); // 結束側面材質設定
    this.platformDefs = [ // 定義三塊方形平台的中心座標與邊長
      { name: 'west', x: -8.5, z: 1.5, size: 8.5, height: 1.2 }, // 左側方形平台資料
      { name: 'east', x: 8.5, z: -1.0, size: 8.5, height: 1.2 }, // 右側方形平台資料
      { name: 'north', x: 0.0, z: -9.5, size: 8.0, height: 1.2 } // 上方/後方方形平台資料
    ]; // 結束平台定義陣列
    this.platformDefs.forEach((p) => { // 逐一建立三塊方形平台
      const geo = new THREE.BoxGeometry(p.size, p.height, p.size); // 建立方形平台立方體幾何體
      const mats = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]; // 指定四個側面與底面用黃黑斜條紋、頂面用草綠色
      const mesh = new THREE.Mesh(geo, mats); // 建立平台網格
      mesh.position.set(p.x, p.height * 0.5 - 0.35, p.z); // 設定平台位置使頂面約位於 y = 0.25
      mesh.castShadow = true; // 允許平台投射陰影
      mesh.receiveShadow = true; // 允許平台接收陰影
      this.platformsGroup.add(mesh); // 將平台加入群組
      p.topY = mesh.position.y + p.height * 0.5; // 記錄平台頂面精確高度供擺放物件與角色使用
    }); // 結束平台建立迴圈
    this.createBridgeBetween(new THREE.Vector3(-4.25, 0.25, 1.5), new THREE.Vector3(4.25, 0.25, -1.0), 2.4); // 建立連接左平台與右平台的黃色欄杆橋
    this.createBridgeBetween(new THREE.Vector3(-5.2, 0.25, -1.8), new THREE.Vector3(-2.5, 0.25, -6.0), 2.2); // 建立連接左平台與上方平台的黃色欄杆橋
    this.createBridgeBetween(new THREE.Vector3(5.2, 0.25, -3.5), new THREE.Vector3(2.5, 0.25, -6.0), 2.2); // 建立連接右平台與上方平台的黃色欄杆橋
  } // 結束 initPlatformsAndBridges

  // 建立兩點之間的橋面與黃色欄杆
  createBridgeBetween(startPt, endPt, width) { // 定義 createBridgeBetween 方法
    const bridgeGroup = new THREE.Group(); // 建立單一座橋的群組
    const delta = new THREE.Vector3().subVectors(endPt, startPt); // 計算起點到終點的向量差
    const length = delta.length(); // 計算橋樑總長度
    const midPt = new THREE.Vector3().addVectors(startPt, endPt).multiplyScalar(0.5); // 計算橋樑中點座標
    const angleY = Math.atan2(delta.x, delta.z); // 計算橋樑在水平面上的旋轉角度
    const deckMat = new THREE.MeshStandardMaterial({ // 建立橋面木板/方塊材質
      color: 0xd9a066, // 設定暖木色橋面
      roughness: 0.75, // 設定粗糙度
      metalness: 0.05 // 設定金屬度
    }); // 結束橋面材質
    const railMat = new THREE.MeshStandardMaterial({ // 建立黃色欄杆材質
      color: 0xffd12e, // 設定亮黃色欄杆顏色
      roughness: 0.45, // 設定光滑度
      metalness: 0.1 // 設定金屬感
    }); // 結束黃色欄杆材質
    const deckGeo = new THREE.BoxGeometry(width, 0.22, length); // 建立橋面方塊幾何體
    const deckMesh = new THREE.Mesh(deckGeo, deckMat); // 建立橋面網格
    deckMesh.position.y = -0.05; // 略微下沉使橋面與平台頂面銜接平順
    deckMesh.castShadow = true; // 橋面投射柔和陰影
    deckMesh.receiveShadow = true; // 橋面接收陰影
    bridgeGroup.add(deckMesh); // 將橋面加入橋群組
    const postCount = Math.max(2, Math.floor(length / 1.4) + 1); // 依橋長決定左右兩側欄杆柱數量
    const postGeo = new THREE.BoxGeometry(0.14, 0.75, 0.14); // 以方塊建立欄杆柱幾何體
    const topRailGeo = new THREE.BoxGeometry(0.14, 0.12, length); // 以方塊建立頂部橫桿幾何體
    [-width * 0.5 + 0.12, width * 0.5 - 0.12].forEach((sideX) => { // 分別處理橋的左側與右側欄杆
      for (let i = 0; i < postCount; i++) { // 沿橋長放置欄杆立柱
        const t = postCount === 1 ? 0.5 : i / (postCount - 1); // 計算插值比例 0 到 1
        const zLocal = THREE.MathUtils.lerp(-length * 0.5 + 0.15, length * 0.5 - 0.15, t); // 計算立柱本地 Z 座標
        const postMesh = new THREE.Mesh(postGeo, railMat); // 建立黃色欄杆立柱網格
        postMesh.position.set(sideX, 0.38, zLocal); // 設定立柱位置於橋面之上
        postMesh.castShadow = true; // 立柱投射陰影
        postMesh.receiveShadow = true; // 立柱接收陰影
        bridgeGroup.add(postMesh); // 將立柱加入橋群組
      } // 結束單側立柱迴圈
      const topRailMesh = new THREE.Mesh(topRailGeo, railMat); // 建立黃色頂部扶手橫桿網格
      topRailMesh.position.set(sideX, 0.72, 0); // 設定扶手高度
      topRailMesh.castShadow = true; // 扶手投射陰影
      topRailMesh.receiveShadow = true; // 扶手接收陰影
      bridgeGroup.add(topRailMesh); // 將扶手加入橋群組
    }); // 結束左右欄杆建立
    bridgeGroup.position.copy(midPt); // 將整座橋移動到兩平台之間的中點
    bridgeGroup.rotation.y = angleY; // 旋轉橋樑使其對齊起點與終點方向
    this.platformsGroup.add(bridgeGroup); // 將橋樑加入平台群組
  } // 結束 createBridgeBetween

  // 建立低多邊形樹：圓柱樹幹 + 三顆大小不同的綠色或紫色多面體球
  createLowPolyTree(x, y, z, leafPalette = 'green') { // 定義 createLowPolyTree 方法
    const treeGroup = new THREE.Group(); // 建立單棵樹的群組
    const trunkHeight = 1.35; // 設定圓柱樹幹高度
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, trunkHeight, 7); // 使用 7 邊形圓柱建立低多邊形樹幹
    const trunkMat = new THREE.MeshStandardMaterial({ // 建立樹幹材質
      color: 0x7c5336, // 設定棕褐色樹幹顏色
      roughness: 0.9, // 設定粗糙度
      metalness: 0.0 // 設定金屬度為 0
    }); // 結束樹幹材質
    const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat); // 建立樹幹網格
    trunkMesh.position.y = trunkHeight * 0.5; // 將樹幹底部對齊 y = 0
    trunkMesh.castShadow = true; // 樹幹投射柔和陰影
    trunkMesh.receiveShadow = true; // 樹幹接收陰影
    treeGroup.add(trunkMesh); // 將樹幹加入樹群組
    const colors = leafPalette === 'purple' // 依據參數選擇綠色或紫色多面體球色票
      ? [0x9b6dff, 0xb58cff, 0x7e4ce6] // 紫色系多面體球顏色組合
      : [0x4ca65c, 0x67c273, 0x3b8c4a]; // 綠色系多面體球顏色組合
    const crownSpecs = [ // 定義三顆大小不同的多面體球參數
      { radius: 0.95, detail: 0, x: 0.0, y: 1.75, z: 0.0, color: colors[0] }, // 主冠層大顆多面體球
      { radius: 0.68, detail: 0, x: 0.62, y: 1.45, z: 0.28, color: colors[1] }, // 右側中型多面體球
      { radius: 0.52, detail: 0, x: -0.55, y: 1.38, z: -0.25, color: colors[2] } // 左側較小多面體球
    ]; // 結束三顆多面體球規格
    crownSpecs.forEach((spec) => { // 逐一建立三顆低多邊形多面體球
      const sphereGeo = new THREE.IcosahedronGeometry(spec.radius, spec.detail); // 建立低多邊形二十面體球幾何體
      const sphereMat = new THREE.MeshStandardMaterial({ // 建立樹冠多面體球材質
        color: spec.color, // 設定對應顏色
        roughness: 0.75, // 設定柔和霧面粗糙度
        metalness: 0.02, // 設定微弱金屬感
        flatShading: true // 開啟平面著色凸顯低多邊形切面
      }); // 結束樹冠材質
      const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat); // 建立多面體球網格
      sphereMesh.position.set(spec.x, spec.y, spec.z); // 設定多面體球相對位置
      sphereMesh.rotation.set(spec.x * 0.8, spec.y * 0.6, spec.z * 0.5); // 給予自然旋轉角度增加立體感
      sphereMesh.castShadow = true; // 多面體球投射柔和陰影
      sphereMesh.receiveShadow = true; // 多面體球接收陰影
      treeGroup.add(sphereMesh); // 將多面體球加入樹群組
    }); // 結束樹冠迴圈
    treeGroup.position.set(x, y, z); // 將整棵樹放置在平台指定座標
    this.scene.add(treeGroup); // 將樹加入場景
  } // 結束 createLowPolyTree

  // 使用方塊與圓柱拼出低多邊形長椅
  createBench(x, y, z, rotY = 0) { // 定義 createBench 方法
    const benchGroup = new THREE.Group(); // 建立長椅群組
    const woodMat = new THREE.MeshStandardMaterial({ // 建立木頭坐墊與椅背材質
      color: 0xe09f5a, // 設定溫暖木色
      roughness: 0.75 // 設定粗糙度
    }); // 結束木頭材質
    const legMat = new THREE.MeshStandardMaterial({ // 建立深色支架材質
      color: 0x3a404a, // 設定深灰鐵件顏色
      roughness: 0.6 // 設定粗糙度
    }); // 結束支架材質
    const seatGeo = new THREE.BoxGeometry(1.8, 0.14, 0.62); // 用方塊建立長椅坐墊
    const seatMesh = new THREE.Mesh(seatGeo, woodMat); // 建立坐墊網格
    seatMesh.position.set(0, 0.48, 0); // 設定坐墊高度
    seatMesh.castShadow = true; // 坐墊投射陰影
    seatMesh.receiveShadow = true; // 坐墊接收陰影
    benchGroup.add(seatMesh); // 加入坐墊
    const backGeo = new THREE.BoxGeometry(1.8, 0.45, 0.12); // 用方塊建立長椅椅背
    const backMesh = new THREE.Mesh(backGeo, woodMat); // 建立椅背網格
    backMesh.position.set(0, 0.76, -0.24); // 設定椅背位置
    backMesh.rotation.x = -0.18; // 稍微向後傾斜增加舒適感
    backMesh.castShadow = true; // 椅背投射陰影
    backMesh.receiveShadow = true; // 椅背接收陰影
    benchGroup.add(backMesh); // 加入椅背
    [-0.72, 0.72].forEach((lx) => { // 在左右兩側建立椅腳與扶手
      [-0.22, 0.22].forEach((lz) => { // 建立前後四支圓柱椅腳
        const legGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.48, 8); // 用圓柱建立椅腳
        const legMesh = new THREE.Mesh(legGeo, legMat); // 建立椅腳網格
        legMesh.position.set(lx, 0.24, lz); // 設定椅腳位置
        legMesh.castShadow = true; // 椅腳投射陰影
        benchGroup.add(legMesh); // 加入椅腳
      }); // 結束前後椅腳迴圈
      const armGeo = new THREE.BoxGeometry(0.08, 0.08, 0.64); // 用方塊建立扶手
      const armMesh = new THREE.Mesh(armGeo, legMat); // 建立扶手網格
      armMesh.position.set(lx, 0.68, 0); // 設定扶手高度
      armMesh.castShadow = true; // 扶手投射陰影
      benchGroup.add(armMesh); // 加入扶手
    }); // 結束左右扶手與椅腳迴圈
    benchGroup.position.set(x, y, z); // 移動長椅到指定座標
    benchGroup.rotation.y = rotY; // 旋轉長椅朝向
    this.scene.add(benchGroup); // 將長椅加入場景
  } // 結束 createBench

  // 使用圓柱、球與方塊拼出低多邊形路燈
  createStreetLamp(x, y, z) { // 定義 createStreetLamp 方法
    const lampGroup = new THREE.Group(); // 建立路燈群組
    const poleMat = new THREE.MeshStandardMaterial({ // 建立燈柱深色金屬材質
      color: 0x2f3640, // 設定深藍灰燈柱顏色
      roughness: 0.5, // 設定粗糙度
      metalness: 0.4 // 設定金屬度
    }); // 結束燈柱材質
    const baseGeo = new THREE.CylinderGeometry(0.24, 0.32, 0.22, 8); // 用圓柱建立燈座
    const baseMesh = new THREE.Mesh(baseGeo, poleMat); // 建立燈座網格
    baseMesh.position.y = 0.11; // 設定燈座高度
    baseMesh.castShadow = true; // 燈座投射陰影
    baseMesh.receiveShadow = true; // 燈座接收陰影
    lampGroup.add(baseMesh); // 加入燈座
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 2.7, 8); // 用圓柱建立主燈桿
    const poleMesh = new THREE.Mesh(poleGeo, poleMat); // 建立燈桿網格
    poleMesh.position.y = 1.45; // 設定燈桿高度
    poleMesh.castShadow = true; // 燈桿投射陰影
    poleMesh.receiveShadow = true; // 燈桿接收陰影
    lampGroup.add(poleMesh); // 加入燈桿
    const armGeo = new THREE.BoxGeometry(0.65, 0.08, 0.08); // 用方塊建立燈臂
    const armMesh = new THREE.Mesh(armGeo, poleMat); // 建立燈臂網格
    armMesh.position.set(0.26, 2.78, 0); // 設定燈臂位置
    armMesh.castShadow = true; // 燈臂投射陰影
    lampGroup.add(armMesh); // 加入燈臂
    const bulbGeo = new THREE.SphereGeometry(0.2, 10, 8); // 用球體建立低多邊形燈罩/燈泡
    const bulbMat = new THREE.MeshStandardMaterial({ // 建立暖黃發光燈泡材質
      color: 0xfff3b0, // 設定燈泡本體顏色
      emissive: 0xffd166, // 設定暖黃自發光色
      emissiveIntensity: 0.85, // 設定自發光強度
      roughness: 0.2 // 設定光滑度
    }); // 結束燈泡材質
    const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat); // 建立燈泡網格
    bulbMesh.position.set(0.54, 2.66, 0); // 設定燈泡懸掛位置
    bulbMesh.castShadow = true; // 燈泡投射陰影
    lampGroup.add(bulbMesh); // 加入燈泡
    lampGroup.position.set(x, y, z); // 移動路燈到指定座標
    this.scene.add(lampGroup); // 將路燈加入場景
  } // 結束 createStreetLamp

  // 在三塊方形平台上擺放綠樹、紫樹、長椅與路燈
  initProps() { // 定義 initProps 方法
    const topY = 0.25; // 平台頂面高度常數
    this.createLowPolyTree(-10.5, topY, 3.5, 'green'); // 左平台綠色多面體球樹
    this.createLowPolyTree(-6.5, topY, 3.8, 'purple'); // 左平台紫色多面體球樹
    this.createLowPolyTree(-10.8, topY, -1.0, 'green'); // 左平台另一棵綠色多面體球樹
    this.createLowPolyTree(10.5, topY, 1.2, 'purple'); // 右平台紫色多面體球樹
    this.createLowPolyTree(7.2, topY, -3.2, 'green'); // 右平台綠色多面體球樹
    this.createLowPolyTree(10.2, topY, -3.6, 'green'); // 右平台另一棵綠色多面體球樹
    this.createLowPolyTree(-2.2, topY, -11.5, 'purple'); // 上方平台紫色多面體球樹
    this.createLowPolyTree(2.4, topY, -11.2, 'green'); // 上方平台綠色多面體球樹
    this.createLowPolyTree(0.0, topY, -12.2, 'green'); // 上方平台中央綠色多面體球樹
    this.createBench(-8.2, topY, -0.5, Math.PI * 0.25); // 左平台長椅
    this.createBench(8.0, topY, 1.8, -Math.PI * 0.35); // 右平台長椅
    this.createBench(0.0, topY, -7.2, 0); // 上方平台長椅
    this.createStreetLamp(-6.2, topY, 0.2); // 左平台路燈
    this.createStreetLamp(6.2, topY, -2.2); // 右平台路燈
    this.createStreetLamp(1.6, topY, -8.2); // 上方平台路燈
  } // 結束 initProps

  // 使用方塊、圓柱與球建立走路行人或騎腳踏車的路人
  createActorMesh(isCyclist, shirtColor, pantsColor) { // 定義 createActorMesh 方法
    const root = new THREE.Group(); // 建立角色總群組
    const bodyGroup = new THREE.Group(); // 建立身體動態群組
    root.add(bodyGroup); // 將身體群組加入總群組
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xffdbac, roughness: 0.7 }); // 建立膚色材質
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 }); // 建立上衣材質
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.75 }); // 建立褲子材質
    const torsoGeo = new THREE.BoxGeometry(0.38, 0.55, 0.24); // 用方塊建立軀幹
    const torsoMesh = new THREE.Mesh(torsoGeo, shirtMat); // 建立軀幹網格
    torsoMesh.position.y = isCyclist ? 0.98 : 0.88; // 依是否騎車微調軀幹高度
    torsoMesh.castShadow = true; // 軀幹投射陰影
    bodyGroup.add(torsoMesh); // 加入軀幹
    const headGeo = new THREE.SphereGeometry(0.2, 10, 8); // 用球體建立頭部
    const headMesh = new THREE.Mesh(headGeo, skinMat); // 建立頭部網格
    headMesh.position.y = isCyclist ? 1.45 : 1.35; // 設定頭部高度
    headMesh.castShadow = true; // 頭部投射陰影
    bodyGroup.add(headMesh); // 加入頭部
    const legGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.52, 7); // 用圓柱建立腿部
    const leftLeg = new THREE.Mesh(legGeo, pantsMat); // 建立左腿網格
    leftLeg.position.set(-0.1, isCyclist ? 0.62 : 0.42, 0); // 設定左腿位置
    leftLeg.castShadow = true; // 左腿投射陰影
    bodyGroup.add(leftLeg); // 加入左腿
    const rightLeg = new THREE.Mesh(legGeo, pantsMat); // 建立右腿網格
    rightLeg.position.set(0.1, isCyclist ? 0.62 : 0.42, 0); // 設定右腿位置
    rightLeg.castShadow = true; // 右腿投射陰影
    bodyGroup.add(rightLeg); // 加入右腿
    let frontWheel = null; // 宣告前輪變數
    let rearWheel = null; // 宣告後輪變數
    if (isCyclist) { // 若為騎腳踏車的路人則加上腳踏車零件
      const bikeMat = new THREE.MeshStandardMaterial({ color: 0x2b59c3, roughness: 0.45 }); // 建立車架材質
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x22252a, roughness: 0.85 }); // 建立輪胎材質
      const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12); // 用圓柱建立腳踏車輪胎
      wheelGeo.rotateZ(Math.PI / 2); // 旋轉圓柱使輪面朝向左右側
      rearWheel = new THREE.Mesh(wheelGeo, tireMat); // 建立後輪網格
      rearWheel.position.set(0, 0.32, -0.45); // 設定後輪位置
      rearWheel.castShadow = true; // 後輪投射陰影
      root.add(rearWheel); // 加入後輪
      frontWheel = new THREE.Mesh(wheelGeo, tireMat); // 建立前輪網格
      frontWheel.position.set(0, 0.32, 0.45); // 設定前輪位置
      frontWheel.castShadow = true; // 前輪投射陰影
      root.add(frontWheel); // 加入前輪
      const frameGeo = new THREE.BoxGeometry(0.08, 0.1, 0.95); // 用方塊建立車身大樑
      const frameMesh = new THREE.Mesh(frameGeo, bikeMat); // 建立車身大樑網格
      frameMesh.position.set(0, 0.5, 0); // 設定車身高度
      frameMesh.castShadow = true; // 車身投射陰影
      root.add(frameMesh); // 加入車身大樑
    } // 結束腳踏車零件建立
    return { root, bodyGroup, leftLeg, rightLeg, frontWheel, rearWheel }; // 回傳角色各部位參考
  } // 結束 createActorMesh

  // 建立多位走路與騎腳踏車的路人，各自設定起點與終點路徑
  initActors() { // 定義 initActors 方法
    const topY = 0.25; // 平台與橋面頂部基準高度
    const actorConfigs = [ // 定義多位路人與騎腳踏車者的起終點路線
      {
        isCyclist: true, // 此角色為騎腳踏車的路人
        speed: 3.4, // 移動速度（單位/秒）
        shirt: 0xff6b6b, // 上衣顏色
        pants: 0x2d3436, // 褲子顏色
        points: [ // 途經點陣列（從一點移動到另一點並循環往返）
          new THREE.Vector3(-8.5, topY, 1.5), // 左平台起點
          new THREE.Vector3(0.0, topY, 0.25), // 橋中央點
          new THREE.Vector3(8.5, topY, -1.0) // 右平台終點
        ] // 結束路線點
      }, // 結束第一位角色設定
      {
        isCyclist: true, // 第二位騎腳踏車的路人
        speed: 3.0, // 移動速度
        shirt: 0x4ecdc4, // 上衣顏色
        pants: 0x3b4252, // 褲子顏色
        points: [ // 路線點陣列
          new THREE.Vector3(0.0, topY, -9.5), // 上方平台起點
          new THREE.Vector3(3.8, topY, -4.75), // 右上連接橋點
          new THREE.Vector3(8.5, topY, -1.0) // 右平台終點
        ] // 結束路線點
      }, // 結束第二位角色設定
      {
        isCyclist: false, // 走路的路人
        speed: 1.5, // 步行速度
        shirt: 0xffbe0b, // 上衣顏色
        pants: 0x264653, // 褲子顏色
        points: [ // 路線點陣列
          new THREE.Vector3(-9.2, topY, 2.2), // 左平台起點
          new THREE.Vector3(-3.8, topY, -3.9), // 左上連接橋點
          new THREE.Vector3(0.0, topY, -9.5) // 上方平台終點
        ] // 結束路線點
      }, // 結束第三位角色設定
      {
        isCyclist: false, // 另一位走路的路人
        speed: 1.35, // 步行速度
        shirt: 0x8338ec, // 上衣顏色
        pants: 0x1d3557, // 褲子顏色
        points: [ // 路線點陣列
          new THREE.Vector3(6.8, topY, -0.5), // 右平台起點
          new THREE.Vector3(0.0, topY, 0.25), // 橋中央點
          new THREE.Vector3(-6.8, topY, 1.1) // 左平台終點
        ] // 結束路線點
      } // 結束第四位角色設定
    ]; // 結束角色設定陣列
    actorConfigs.forEach((cfg) => { // 逐一建立角色並加入場景與更新清單
      const parts = this.createActorMesh(cfg.isCyclist, cfg.shirt, cfg.pants); // 建立角色 3D 模型
      parts.root.position.copy(cfg.points[0]); // 將角色放在第一個路徑點上
      this.scene.add(parts.root); // 將角色加入 3D 場景
      this.actors.push({ // 將角色狀態物件推入 this.actors
        ...cfg, // 展開設定欄位
        parts, // 儲存模型各部位參考
        targetIndex: 1, // 設定下一個前往的路徑點索引
        direction: 1, // 路徑前進方向（1 為正向，-1 為反向）
        phase: Math.random() * Math.PI * 2 // 隨機初始擺動相位避免動作完全同步
      }); // 結束推入角色狀態
    }); // 結束角色建立迴圈
  } // 結束 initActors

  // 每幀更新水面微動、路人移動與肢體動畫
  updateActorsAndWater(delta) { // 定義 updateActorsAndWater 方法
    const elapsed = this.clock.getElapsedTime(); // 取得自開始以來的累積時間
    this.waterMesh.position.y = -0.35 + Math.sin(elapsed * 1.6) * 0.04; // 讓淡藍色水面產生輕微上下起伏
    this.actors.forEach((actor) => { // 逐一更新每位路人或騎腳踏車者的位置與姿態
      const targetPos = actor.points[actor.targetIndex]; // 取得目前目標點座標
      const currentPos = actor.parts.root.position; // 取得角色目前座標
      const toTarget = new THREE.Vector3().subVectors(targetPos, currentPos); // 計算目前位置到目標點的向量
      const dist = toTarget.length(); // 計算剩餘距離
      const step = actor.speed * delta; // 計算本幀可移動距離
      if (dist <= step || dist < 0.02) { // 若已抵達或非常接近目標點
        currentPos.copy(targetPos); // 直接對齊目標點座標
        if (actor.targetIndex === actor.points.length - 1) { // 若到達最後一個點
          actor.direction = -1; // 改為往回走
        } else if (actor.targetIndex === 0) { // 若回到起點
          actor.direction = 1; // 改為往前走
        } // 結束端點判斷
        actor.targetIndex += actor.direction; // 更新下一個目標點索引
      } else { // 尚未抵達目標點時持續朝目標移動
        toTarget.normalize(); // 單位化移動方向向量
        currentPos.addScaledVector(toTarget, step); // 沿方向移動 step 距離
        const heading = Math.atan2(toTarget.x, toTarget.z); // 計算面向目標點的水平旋轉角度
        actor.parts.root.rotation.y = heading; // 讓角色面向移動方向
      } // 結束移動分支
      actor.phase += delta * (actor.isCyclist ? 10 : 7); // 依走路或騎車更新擺動相位
      const swing = Math.sin(actor.phase) * (actor.isCyclist ? 0.35 : 0.55); // 計算雙腳擺動幅度
      actor.parts.leftLeg.rotation.x = swing; // 更新左腿擺動角度
      actor.parts.rightLeg.rotation.x = -swing; // 更新右腿反向擺動角度
      actor.parts.bodyGroup.position.y = Math.abs(Math.cos(actor.phase)) * (actor.isCyclist ? 0.03 : 0.05); // 加入輕微上下起伏步態
      if (actor.isCyclist && actor.parts.frontWheel && actor.parts.rearWheel) { // 若為騎車者則轉動前後輪
        const wheelSpin = actor.speed * delta * 3.1; // 計算車輪轉動弧度
        actor.parts.frontWheel.rotation.x += wheelSpin; // 轉動前輪
        actor.parts.rearWheel.rotation.x += wheelSpin; // 轉動後輪
      } // 結束車輪轉動
    }); // 結束角色更新迴圈
  } // 結束 updateActorsAndWater

  // 渲染單一影格畫面
  render() { // 定義 render 方法
    const delta = Math.min(this.clock.getDelta(), 0.05); // 取得每幀時間差並上限設為 0.05 秒避免切分頁跳動
    this.updateActorsAndWater(delta); // 更新水面與所有路人動畫
    this.renderer.render(this.scene, this.camera); // 透過 Three.js 渲染器繪製場景
  } // 結束 render

  // 視窗大小改變時同步更新攝影機寬高比與渲染器尺寸
  handleResize(width, height) { // 定義 handleResize 方法
    const safeHeight = Math.max(height, 1); // 確保高度不為 0
    this.camera.aspect = width / safeHeight; // 更新透視攝影機寬高比
    this.camera.updateProjectionMatrix(); // 重新計算投影矩陣
    this.renderer.setSize(width, safeHeight); // 更新 WebGL 渲染器像素尺寸
  } // 結束 handleResize
} // 結束 FloatingPlatformScene 類別