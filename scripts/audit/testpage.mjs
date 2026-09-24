// Local test page for omni_web: nothing here touches the internet or any real account.
import http from 'node:http';
import fs from 'node:fs';
const html = `<!doctype html><html><head><meta charset="utf-8"><title>Hyperion Test Page</title></head><body style="font-family:sans-serif">
<h1>Pagina de prueba Hyperion</h1>
<nav><a href="/otra">Ir a otra pagina</a> | <button id="menu" onclick="document.getElementById('sub').style.display='block'">Menu</button></nav>
<div id="sub" style="display:none"><button onclick="document.getElementById('estado').textContent='Submenu abierto'">Opcion A</button></div>
<p><label>Nombre <input id="nombre" placeholder="Escribe tu nombre"></label></p>
<p><label>Clave <input id="clave" type="password" placeholder="Contrasena"></label></p>
<button id="guardar" onclick="document.getElementById('estado').textContent='Guardado: '+document.getElementById('nombre').value">Guardar</button>
<button onclick="document.getElementById('estado').textContent='Cancelado'">Cancelar</button>
<button onclick="document.getElementById('estado').textContent='Duplicado 1'">Aceptar</button><button onclick="document.getElementById('estado').textContent='Duplicado 2'">Aceptar</button>
<p id="estado">Sin acciones</p></body></html>`;
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(q.url === '/otra' ? '<title>Otra pagina</title><h1>Otra pagina</h1><a href="/">Volver</a>' : html); });
srv.listen(0, '127.0.0.1', () => { const url = `http://127.0.0.1:${srv.address().port}/`; fs.mkdirSync('.hyperion/audit', { recursive: true }); fs.writeFileSync('.hyperion/audit/testpage.url', url); console.log(url); });
