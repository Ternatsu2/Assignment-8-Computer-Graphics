"use strict";

// Global WebGL state
let gl;

// Program
let sphereGlobeProgram;

// Textures
let worldTexture = null;     // 1_earth_16k.jpg
let myImageTexture = null;   // myImage.jpg
let procTexture = null;      // procedural texture (checkerboard)

// VAOs
let mySphere = null;
let myCube = null;

// What is currently showing
let nowShowing = "Sphere";   // "Sphere" or "Cube"

// Which texture is active
// "globe" = worldTexture, "image" = myImageTexture, "proc" = procTexture
let curTexture = "globe";

// Rotation angles
let anglesReset   = [30.0, 30.0, 0.0];
let cube_angles   = [30.0, 30.0, 0.0];
let sphere_angles = [180.0, 180.0, 0.0];
let angles        = sphere_angles;
let angleInc      = 5.0;

// -------------------------------------------------------------
// Helper: load an Image object into a texture and set parameters
// -------------------------------------------------------------
function doLoad(theTexture, theImage) {
    gl.bindTexture(gl.TEXTURE_2D, theTexture);
    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        theImage
    );

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.bindTexture(gl.TEXTURE_2D, null);

    // Draw once the texture is ready
    draw();
}

// -------------------------------------------------------------
// Set up all textures used in this assignment
// 1. Globe image (1_earth_16k.jpg)
// 2. Your image (myImage.jpg)
// 3. Procedural texture (created in CPU but used in shader with mode)
// -------------------------------------------------------------
function setUpTextures() {
    // 1. Globe texture
    worldTexture = gl.createTexture();
    const worldImage = new Image();
    worldImage.src = "1_earth_16k.jpg";
    worldImage.onload = function () {
        doLoad(worldTexture, worldImage);
    };

    // 2. Your own image
    myImageTexture = gl.createTexture();
    const myImage = new Image();
    myImage.src = "myImage.jpg";
    myImage.onload = function () {
        doLoad(myImageTexture, myImage);
    };

    // 3. Procedural texture (checkerboard)
    const size = 256;
    const data = new Uint8Array(size * size * 4);

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            // checker size
            const checkSize = 32;
            const cx = Math.floor(x / checkSize);
            const cy = Math.floor(y / checkSize);
            const checker = (cx + cy) % 2;

            const index = (y * size + x) * 4;

            // two colors
            let r, g, b, a;
            if (checker === 0) {
                r = 230;
                g = 230;
                b = 230;
                a = 255;
            } else {
                r = 40;
                g = 100;
                b = 200;
                a = 255;
            }

            data[index + 0] = r;
            data[index + 1] = g;
            data[index + 2] = b;
            data[index + 3] = a;
        }
    }

    procTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, procTexture);
    gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        size,
        size,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        data
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, null);
}

// -------------------------------------------------------------
// Draw the current shape with the current texture
// -------------------------------------------------------------
function drawCurrentShape() {
    // Choose which shape to draw
    let object = mySphere;
    if (nowShowing === "Cube") {
        object = myCube;
    }

    const program = sphereGlobeProgram;
    gl.useProgram(program);

    // Choose which texture object to bind and texture mode for shader
    let textureToUse = worldTexture;
    let mode = 0; // 0 = globe, 1 = image, 2 = procedural

    if (curTexture === "image") {
        textureToUse = myImageTexture;
        mode = 1;
    } else if (curTexture === "proc") {
        textureToUse = procTexture;
        mode = 2;
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textureToUse);
    gl.uniform1i(program.uTheTexture, 0);
    gl.uniform1i(program.uTextureMode, mode);

    // Set rotation uniform
    gl.uniform3fv(program.uTheta, new Float32Array(angles));

    // Bind VAO and draw
    gl.bindVertexArray(object.VAO);
    gl.drawElements(gl.TRIANGLES, object.indices.length, gl.UNSIGNED_SHORT, 0);
}

// -------------------------------------------------------------
// Create a program with given vertex and fragment shader ids
// -------------------------------------------------------------
function initProgram(vertexid, fragmentid) {
    const vertexShader = getShader(vertexid);
    const fragmentShader = getShader(fragmentid);

    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error("Could not initialize shaders");
    }

    gl.useProgram(program);

    // Attributes
    program.aVertexPosition = gl.getAttribLocation(program, "aVertexPosition");
    program.aUV = gl.getAttribLocation(program, "aUV");

    // Uniforms
    program.uTheTexture = gl.getUniformLocation(program, "theTexture");
    program.uTheta = gl.getUniformLocation(program, "theta");
    program.uTextureMode = gl.getUniformLocation(program, "textureMode");

    return program;
}

// -------------------------------------------------------------
// Create VAOs for shapes
// -------------------------------------------------------------
function createShapes() {
    // Sphere
    mySphere = new Sphere(20, 20);
    mySphere.VAO = bindVAO(mySphere, sphereGlobeProgram);

    // Cube
    myCube = new Cube(20);
    myCube.VAO = bindVAO(myCube, sphereGlobeProgram);
}

// -------------------------------------------------------------
// Utility: get and compile shader from script tag
// -------------------------------------------------------------
function getShader(id) {
    const script = document.getElementById(id);
    const shaderString = script.text.trim();

    let shader;
    if (script.type === "x-shader/x-vertex") {
        shader = gl.createShader(gl.VERTEX_SHADER);
    } else if (script.type === "x-shader/x-fragment") {
        shader = gl.createShader(gl.FRAGMENT_SHADER);
    } else {
        return null;
    }

    gl.shaderSource(shader, shaderString);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error("Compiling shader " + id + " " + gl.getShaderInfoLog(shader));
        return null;
    }

    return shader;
}

// -------------------------------------------------------------
// Bind VAO for a given shape and program
// -------------------------------------------------------------
function bindVAO(shape, program) {
    const theVAO = gl.createVertexArray();
    gl.bindVertexArray(theVAO);

    // Vertex positions
    const myVertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, myVertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shape.points), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(program.aVertexPosition);
    gl.vertexAttribPointer(program.aVertexPosition, 3, gl.FLOAT, false, 0, 0);

    // UVs
    const uvBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shape.uv), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(program.aUV);
    gl.vertexAttribPointer(program.aUV, 2, gl.FLOAT, false, 0, 0);

    // Element indices
    const myIndexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, myIndexBuffer);
    gl.bufferData(
        gl.ELEMENT_ARRAY_BUFFER,
        new Uint16Array(shape.indices),
        gl.STATIC_DRAW
    );

    // Cleanup
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);

    return theVAO;
}

// -------------------------------------------------------------
// Draw the scene
// -------------------------------------------------------------
function draw() {
    if (!gl) {
        return;
    }

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);

    drawCurrentShape();

    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
}

// -------------------------------------------------------------
// Keyboard handler
// -------------------------------------------------------------
function gotKey(event) {
    const key = event.key;

    let needRedraw = true;

    switch (key) {
        // Rotation with letters
        case "x":
            angles[0] -= angleInc;
            break;
        case "X":
            angles[0] += angleInc;
            break;

        case "y":
            angles[1] -= angleInc;
            break;
        case "Y":
            angles[1] += angleInc;
            break;

        case "z":
            angles[2] -= angleInc;
            break;
        case "Z":
            angles[2] += angleInc;
            break;

        // Rotation with arrow keys
        case "ArrowUp":
            angles[0] -= angleInc;
            break;
        case "ArrowDown":
            angles[0] += angleInc;
            break;
        case "ArrowLeft":
            angles[1] -= angleInc;
            break;
        case "ArrowRight":
            angles[1] += angleInc;
            break;

        // Reset rotation for current shape
        case "r":
        case "R":
            if (nowShowing === "Sphere") {
                sphere_angles = [180.0, 180.0, 0.0];
                angles = sphere_angles;
            } else {
                cube_angles = [30.0, 30.0, 0.0];
                angles = cube_angles;
            }
            break;

        // Switch shape
        case "s":
        case "S":
            nowShowing = "Sphere";
            angles = sphere_angles;
            break;
        case "c":
            case "C":
            nowShowing = "Cube";
            angles = cube_angles;
            break;

        // Switch texture
        case "g":
        case "G":
            curTexture = "globe";
            break;
        case "i":
        case "I":
            curTexture = "image";
            break;
        case "p":
        case "P":
            curTexture = "proc";
            break;

        default:
            needRedraw = false;
            break;
    }

    if (needRedraw) {
        draw();
    }
}

// -------------------------------------------------------------
// Init function - entry point
// -------------------------------------------------------------
function init() {
    const canvas = document.getElementById("webgl-canvas");
    if (!canvas) {
        console.error("No canvas with id 'webgl-canvas' on this page.");
        return null;
    }

    gl = canvas.getContext("webgl2");
    if (!gl) {
        console.error("No WebGL 2.0 context");
        return null;
    }

    // Keyboard
    window.addEventListener("keydown", gotKey, false);

    // GL setup
    gl.clearColor(0.0, 0.0, 0.0, 1.0);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);
    gl.depthFunc(gl.LEQUAL);
    gl.clearDepth(1.0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

    // Shaders
    sphereGlobeProgram = initProgram("sphereMap-V", "sphereMap-F");

    // Shapes
    createShapes();

    // Textures
    setUpTextures();

    // Initial draw
    draw();
}
