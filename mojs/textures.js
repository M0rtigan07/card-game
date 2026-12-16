/**
 * Carga una hoja de sprites y, si hace falta, le quita el fondo gris/negro.
 * callback(urlOData, anchoCelda, altoCelda, info)
 *
 * opciones:
 *   columns / rows  Cómo está dividida la hoja (6x3 por defecto: la del anciano).
 *   hoja(ancho, alto) -> { columns, rows }  Alternativa a columns/rows para deducirlo de la imagen.
 *   limpiar         true (por defecto), false, o "auto": limpia solo si la imagen NO trae ya transparencia.
 *   onError(error)  Se llama si la imagen no se puede cargar.
 */
export function limpiarFondoSprite(urlImagen, callback, opciones = {}) {
    const { columns = 6, rows = 3, hoja = null, limpiar = true, onError = null } = opciones;
    const img = new Image();
    img.crossOrigin = "Anonymous";

    img.onerror = function () {
        const error = new Error(`No se pudo cargar el sprite "${urlImagen}". Revisa la ruta y que el archivo exista.`);
        console.error("[mundo-oscuro]", error.message);
        if (onError) onError(error);
    };

    img.onload = function () {
        const hojaFinal = hoja ? hoja(img.width, img.height) : { columns, rows };
        const celdaAncho = Math.max(1, Math.floor(img.width / hojaFinal.columns));
        const celdaAlto = Math.max(1, Math.floor(img.height / hojaFinal.rows));
        const info = { ancho: img.width, alto: img.height, columns: hojaFinal.columns, rows: hojaFinal.rows, limpiado: false };

        try {
            const tempCanvas = document.createElement("canvas");
            tempCanvas.width = img.width;
            tempCanvas.height = img.height;
            const ctx = tempCanvas.getContext("2d");
            ctx.drawImage(img, 0, 0);

            const imgData = ctx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
            const data = imgData.data;

            // ¿Ya es transparente? Se mira el alfa de las cuatro esquinas.
            const esquinas = [
                0,
                (img.width - 1) * 4,
                (img.height - 1) * img.width * 4,
                ((img.height - 1) * img.width + img.width - 1) * 4
            ];
            const yaTransparente = esquinas.every(i => data[i + 3] < 128);
            const debeLimpiar = limpiar === "auto" ? !yaTransparente : Boolean(limpiar);

            if (debeLimpiar) {
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];

                    const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
                    const esGrisFondo = maxDiff < 12 && r > 40 && r < 220;
                    const esLineaNegra = r < 25 && g < 25 && b < 25;

                    if (esGrisFondo || esLineaNegra) {
                        data[i + 3] = 0;
                    }
                }
                ctx.putImageData(imgData, 0, 0);
                info.limpiado = true;
            }

            callback(debeLimpiar ? tempCanvas.toDataURL("image/png") : urlImagen, celdaAncho, celdaAlto, info);
        } catch (error) {
            // Con el canvas "contaminado" (p. ej. abriendo el HTML desde file://) no se puede leer el píxel:
            // se usa la imagen tal cual, sin limpiar, en vez de dejar el sprite sin crear.
            console.warn("[mundo-oscuro] No se pudo limpiar el fondo de", urlImagen, "-", error.message);
            callback(urlImagen, celdaAncho, celdaAlto, info);
        }
    };

    img.src = urlImagen;
}

export function crearTexturaPiedra(scene, { escala = 2.5, nombre = "piedraTex", brillo = 1 } = {}) {
    const tex = new BABYLON.DynamicTexture(nombre, 512, scene, false);
    const ctx = tex.getContext();
    let seed = 8147;
    const aleatorio = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    };

    ctx.fillStyle = "#171b20";
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 8; row++) {
        const y = row * 64;
        const offset = row % 2 === 0 ? 0 : -64;
        for (let x = offset; x < 512; x += 128) {
            const tone = Math.min(247, Math.floor((67 + Math.floor(aleatorio() * 28)) * brillo));
            ctx.fillStyle = `rgb(${tone}, ${tone + 3}, ${tone + 8})`;
            ctx.fillRect(x + 3, y + 3, 122, 58);
            ctx.fillStyle = "rgba(211, 222, 230, 0.12)";
            ctx.fillRect(x + 5, y + 5, 118, 2);
            ctx.fillStyle = "rgba(4, 7, 10, 0.32)";
            ctx.fillRect(x + 5, y + 58, 118, 2);

            for (let fleck = 0; fleck < 18; fleck++) {
                const shade = aleatorio() > 0.5 ? 255 : 0;
                ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${0.025 + aleatorio() * 0.07})`;
                ctx.fillRect(
                    x + 5 + aleatorio() * 116,
                    y + 7 + aleatorio() * 48,
                    2 + aleatorio() * 8,
                    1 + aleatorio() * 3
                );
            }
        }
    }

    tex.update();
    tex.uScale = escala;
    tex.vScale = escala;
    tex.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
    tex.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
    return tex;
}

export function crearTexturaCielo(scene) {
    const tex = new BABYLON.DynamicTexture("cieloOscuroTex", { width: 1024, height: 512 }, scene, false);
    const ctx = tex.getContext();
    let seed = 1279;
    const aleatorio = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    const gradient = ctx.createLinearGradient(0, 0, 0, 512);
    gradient.addColorStop(0, "#050712");
    gradient.addColorStop(0.45, "#15122b");
    gradient.addColorStop(0.78, "#28223d");
    gradient.addColorStop(1, "#4a3846");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1024, 512);

    const riftGlow = ctx.createRadialGradient(540, 415, 6, 540, 415, 340);
    riftGlow.addColorStop(0, "rgba(186, 128, 214, 0.42)");
    riftGlow.addColorStop(0.35, "rgba(116, 78, 152, 0.22)");
    riftGlow.addColorStop(0.7, "rgba(64, 56, 98, 0.1)");
    riftGlow.addColorStop(1, "rgba(16, 22, 38, 0)");
    ctx.fillStyle = riftGlow;
    ctx.fillRect(140, 120, 800, 392);

    for (let band = 0; band < 18; band++) {
        const bx = aleatorio() * 1024;
        const by = 180 + aleatorio() * 210;
        const bw = 90 + aleatorio() * 220;
        const bh = 10 + aleatorio() * 26;
        ctx.fillStyle = band % 2 === 0
            ? `rgba(88, 72, 118, ${0.06 + aleatorio() * 0.08})`
            : `rgba(24, 29, 46, ${0.12 + aleatorio() * 0.12})`;
        ctx.beginPath();
        ctx.ellipse(bx, by, bw, bh, (aleatorio() - 0.5) * 0.18, 0, Math.PI * 2);
        ctx.fill();
    }

    for (let star = 0; star < 480; star++) {
        const x = aleatorio() * 1024;
        const y = aleatorio() * 350;
        const radius = 0.25 + aleatorio() * 0.7;
        const alpha = 0.25 + aleatorio() * 0.7;
        ctx.fillStyle = star % 9 === 0
            ? `rgba(214, 178, 255, ${alpha})`
            : `rgba(222, 230, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
    }

    tex.update();
    tex.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
    tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
    return tex;
}

export function crearTexturaHierba(scene) {
    const tex = new BABYLON.DynamicTexture("hierbaTex", 1024, scene, false);
    const ctx = tex.getContext();
    let seed = 3907;
    const aleatorio = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    ctx.fillStyle = "#222929";
    ctx.fillRect(0, 0, 1024, 1024);

    for (let patch = 0; patch < 2800; patch++) {
        const roll = aleatorio();
        ctx.fillStyle = roll > 0.62
            ? `rgba(74, 88, 66, ${0.04 + aleatorio() * 0.1})`
            : roll > 0.3
                ? `rgba(54, 48, 72, ${0.03 + aleatorio() * 0.08})`
                : `rgba(7, 12, 16, ${0.04 + aleatorio() * 0.12})`;
        ctx.beginPath();
        ctx.ellipse(
            aleatorio() * 1024,
            aleatorio() * 1024,
            2 + aleatorio() * 22,
            2 + aleatorio() * 12,
            aleatorio() * Math.PI,
            0,
            Math.PI * 2
        );
        ctx.fill();
    }

    for (let blade = 0; blade < 6500; blade++) {
        const x = aleatorio() * 1024;
        const y = aleatorio() * 1024;
        ctx.strokeStyle = aleatorio() > 0.55
            ? "rgba(116, 126, 98, 0.18)"
            : "rgba(5, 10, 14, 0.24)";
        ctx.lineWidth = 0.7 + aleatorio();
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + aleatorio() * 4 - 2, y - 2 - aleatorio() * 6);
        ctx.stroke();
    }

    tex.update();
    tex.uScale = 24;
    tex.vScale = 36;
    tex.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
    tex.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
    return tex;
}

export function crearTexturaMadera(scene) {
    const tex = new BABYLON.DynamicTexture("maderaTex", 512, scene, false);
    const ctx = tex.getContext();
    let seed = 719;
    const aleatorio = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    ctx.fillStyle = "#241912";
    ctx.fillRect(0, 0, 512, 512);
    for (let plank = 0; plank < 4; plank++) {
        const x = plank * 128;
        const tone = 54 + Math.floor(aleatorio() * 25);
        ctx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.67)}, ${Math.floor(tone * 0.42)})`;
        ctx.fillRect(x + 3, 0, 122, 512);
        ctx.fillStyle = "rgba(8, 5, 3, 0.55)";
        ctx.fillRect(x, 0, 3, 512);
        for (let grain = 0; grain < 24; grain++) {
            const gx = x + 8 + aleatorio() * 108;
            ctx.strokeStyle = `rgba(14, 8, 4, ${0.12 + aleatorio() * 0.2})`;
            ctx.lineWidth = 1 + aleatorio() * 2;
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.bezierCurveTo(
                gx + aleatorio() * 8 - 4, 170,
                gx + aleatorio() * 8 - 4, 340,
                gx + aleatorio() * 8 - 4, 512
            );
            ctx.stroke();
        }
    }
    tex.update();
    return tex;
}

export function construirRuinasExteriores(scene, matPiedra) {
    const matRuina = new BABYLON.StandardMaterial("matRuinaExtraña", scene);
    matRuina.diffuseTexture = matPiedra.diffuseTexture;
    matRuina.diffuseColor = new BABYLON.Color3(0.76, 0.72, 0.86);
    matRuina.specularColor = new BABYLON.Color3(0.14, 0.13, 0.18);

    const columnas = [
        [-6.8, 1.8, 4.2, 0.85, 3.6, 0.08, -0.14],
        [-5.6, 1.1, 14.8, 0.75, 2.2, -0.18, 0.22],
        [4.8, 2.1, 14.5, 0.9, 4.2, 0.05, 0.11],
        [9.5, 1.5, 6.2, 0.8, 3.0, -0.09, -0.06],
        [21.5, 2.3, 15.2, 0.95, 4.6, 0.07, -0.12],
        [24.2, 1.2, 23.8, 0.85, 2.4, 0.24, 0.15]
    ];
    columnas.forEach(([x, y, z, diam, h, rx, rz], idx) => {
        const col = BABYLON.MeshBuilder.CreateCylinder(
            `ruina-columna-${idx}`,
            { height: h, diameterTop: diam * 0.86, diameterBottom: diam, tessellation: 10 },
            scene
        );
        col.position.set(x, y, z);
        col.rotation.set(rx, idx * 0.7, rz);
        col.material = matRuina;
        col.isPickable = false;
    });

    const bloques = [
        [-4.5, 0.35, 5.2, 1.6, 0.7, 1.2, 0.2],
        [2.4, 0.25, 13.0, 1.9, 0.5, 1.3, -0.35],
        [12.5, 0.3, 15.8, 1.5, 0.6, 1.1, 0.45],
        [18.2, 0.22, 18.5, 2.1, 0.45, 1.4, -0.15]
    ];
    bloques.forEach(([x, y, z, w, h, d, ry], idx) => {
        const block = BABYLON.MeshBuilder.CreateBox(
            `ruina-bloque-${idx}`,
            { width: w, height: h, depth: d },
            scene
        );
        block.position.set(x, y, z);
        block.rotation.y = ry;
        block.material = matRuina;
        block.isPickable = false;
    });

    const arcoIzq = BABYLON.MeshBuilder.CreateBox("ruina-arco-izq", { width: 0.75, height: 3.4, depth: 0.75 }, scene);
    arcoIzq.position.set(7.6, 1.7, 17.5);
    arcoIzq.rotation.z = 0.08;
    arcoIzq.material = matRuina;
    arcoIzq.isPickable = false;

    const arcoDintel = BABYLON.MeshBuilder.CreateBox("ruina-arco-dintel", { width: 2.6, height: 0.55, depth: 0.8 }, scene);
    arcoDintel.position.set(8.6, 3.45, 17.5);
    arcoDintel.rotation.z = -0.14;
    arcoDintel.material = matRuina;
    arcoDintel.isPickable = false;
}

const ALTURA_MURO = 5;
const GROSOR_MURO = 1;
const BALDOSA = 4; // metros de pared que cubre una repetición de la textura

/** Repite la textura según el tamaño real de cada cara, para que los ladrillos no se estiren. */
function ajustarUVsAlTamano(mesh, ancho, alto, fondo) {
    const uvs = mesh.getVerticesData(BABYLON.VertexBuffer.UVKind);
    const normales = mesh.getVerticesData(BABYLON.VertexBuffer.NormalKind);
    if (!uvs || !normales) return;

    for (let i = 0; i < normales.length / 3; i++) {
        const nx = Math.abs(normales[i * 3]);
        const ny = Math.abs(normales[i * 3 + 1]);
        let repU;
        let repV;
        if (ny > 0.5) { repU = ancho / BALDOSA; repV = fondo / BALDOSA; }          // tapa superior / inferior
        else if (nx > 0.5) { repU = fondo / BALDOSA; repV = alto / BALDOSA; }       // caras que miran a ±X
        else { repU = ancho / BALDOSA; repV = alto / BALDOSA; }                     // caras que miran a ±Z
        uvs[i * 2] *= repU;
        uvs[i * 2 + 1] *= repV;
    }
    mesh.setVerticesData(BABYLON.VertexBuffer.UVKind, uvs);
}

/** Un muro recto entre dos puntos de su línea central (alineado a los ejes). Se alarga medio grosor por punta para cerrar las esquinas. */
function crearMuroLaberinto(scene, material, [x1, z1, x2, z2], indice) {
    const recorreX = z1 === z2;
    const largo = Math.abs(recorreX ? x2 - x1 : z2 - z1) + GROSOR_MURO;
    const ancho = recorreX ? largo : GROSOR_MURO;
    const fondo = recorreX ? GROSOR_MURO : largo;

    const muro = BABYLON.MeshBuilder.CreateBox(
        `maze-wall-${indice}`,
        { width: ancho, height: ALTURA_MURO, depth: fondo },
        scene
    );
    muro.position.set((x1 + x2) / 2, ALTURA_MURO / 2, (z1 + z2) / 2);
    muro.material = material;
    ajustarUVsAlTamano(muro, ancho, ALTURA_MURO, fondo);
    return muro;
}

/**
 * Plano del laberinto (x: 0–50, z: 38–65). Líneas centrales de los muros:
 *
 *  - Pasillo de entrada: x = 15 (ancho 4), de z = 38 a z = 49. Hueco en el muro norte.
 *  - Pasillo principal:  z = 52 (ancho 5), de x = 0 a x = 50. Es el que recorren los nodos del juego.
 *  - Hueco de la puerta de salida en el muro este (z 50,5 – 53,5).
 *  - Callejones sin salida: uno al norte (x = 35) y dos al sur (x = 8 y x = 28).
 */
const SEGMENTOS_LABERINTO = [
    // Perímetro
    [0, 38, 12.5, 38], [17.5, 38, 50, 38],
    [0, 38, 0, 65],
    [50, 38, 50, 50], [50, 54, 50, 65],
    [0, 65, 50, 65],
    // Pasillo de entrada
    [12.5, 38, 12.5, 49], [17.5, 38, 17.5, 49],
    // Pasillo principal: pared norte (huecos en x 13–17 y 33–37) y pared sur (huecos en x 6–10 y 26–30)
    [0, 49, 12.5, 49], [17.5, 49, 32.5, 49], [37.5, 49, 50, 49],
    [0, 55, 5.5, 55], [10.5, 55, 25.5, 55], [30.5, 55, 50, 55],
    // Callejones sin salida
    [32.5, 38, 32.5, 49], [37.5, 38, 37.5, 49],
    [5.5, 55, 5.5, 65], [10.5, 55, 10.5, 65],
    [25.5, 55, 25.5, 65], [30.5, 55, 30.5, 65]
];

// [x, z, mira a]  (mira a: -1 = pared que da al norte, 1 = pared que da al sur, 0 = pared oeste/este)
const ANTORCHAS_LABERINTO = [
    [13.2, 41, 0], [16.8, 45, 0],
    [6, 49.7, 1], [23, 49.7, 1], [43, 49.7, 1],
    [15, 54.3, -1], [36, 54.3, -1], [47, 54.3, -1]
];

export function construirLaberinto(scene) {
    const materialMuro = new BABYLON.StandardMaterial("matMuroLaberinto", scene);
    materialMuro.diffuseTexture = crearTexturaPiedra(scene, { escala: 1, nombre: "muroLaberintoTex", brillo: 1.45 });
    materialMuro.specularColor = new BABYLON.Color3(0.08, 0.08, 0.1);
    materialMuro.emissiveColor = new BABYLON.Color3(0.05, 0.05, 0.07);
    materialMuro.maxSimultaneousLights = 8; // hay más de 4 luces en la escena

    SEGMENTOS_LABERINTO.forEach((segmento, indice) => crearMuroLaberinto(scene, materialMuro, segmento, indice));

    // Dintel sobre el hueco de la puerta de salida (la puerta de madera mide 3,4 de alto)
    const dintel = BABYLON.MeshBuilder.CreateBox("maze-dintel-salida", { width: GROSOR_MURO, height: ALTURA_MURO - 3.4, depth: 3.2 }, scene);
    dintel.position.set(50, 3.4 + (ALTURA_MURO - 3.4) / 2, 52);
    dintel.material = materialMuro;
    ajustarUVsAlTamano(dintel, GROSOR_MURO, ALTURA_MURO - 3.4, 3.2);

    // Suelo de losas: sin él, el laberinto estaría sobre la hierba
    const texturaSuelo = crearTexturaPiedra(scene, { escala: 1, nombre: "sueloLaberintoTex", brillo: 1.15 });
    texturaSuelo.uScale = 51 / BALDOSA;
    texturaSuelo.vScale = 28 / BALDOSA;
    const materialSuelo = new BABYLON.StandardMaterial("matSueloLaberinto", scene);
    materialSuelo.diffuseTexture = texturaSuelo;
    materialSuelo.specularColor = new BABYLON.Color3(0.05, 0.05, 0.06);
    materialSuelo.maxSimultaneousLights = 8;
    const suelo = BABYLON.MeshBuilder.CreateGround("maze-floor", { width: 51, height: 28 }, scene);
    suelo.position.set(25, 0.02, 51.5);
    suelo.material = materialSuelo;

    // Antorchas: solo decorativas (no son luces), para que se adivine el pasillo en la penumbra
    const materialPalo = new BABYLON.StandardMaterial("matAntorchaPalo", scene);
    materialPalo.diffuseColor = new BABYLON.Color3(0.22, 0.13, 0.07);
    const materialLlama = new BABYLON.StandardMaterial("matAntorchaLlama", scene);
    materialLlama.emissiveColor = new BABYLON.Color3(1, 0.62, 0.22);
    materialLlama.disableLighting = true;

    ANTORCHAS_LABERINTO.forEach(([x, z], indice) => {
        const palo = BABYLON.MeshBuilder.CreateCylinder(`maze-antorcha-palo-${indice}`, { height: 0.7, diameter: 0.12 }, scene);
        palo.position.set(x, 2.2, z);
        palo.material = materialPalo;
        palo.isPickable = false;

        const llama = BABYLON.MeshBuilder.CreateSphere(`maze-antorcha-llama-${indice}`, { diameter: 0.3, segments: 8 }, scene);
        llama.position.set(x, 2.75, z);
        llama.scaling.y = 1.5;
        llama.material = materialLlama;
        llama.isPickable = false;
    });

    return { materialMuro, materialSuelo };
}
