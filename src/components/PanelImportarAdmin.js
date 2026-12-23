'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import ListaProductosAdmin from '@/components/ListaProductosAdmin';

export default function PanelImportarAdmin({ productosIniciales, errorProductos }) {
  const router = useRouter();

  const [archivosImagen, setArchivosImagen] = useState([]);
  const [vincularPorSku, setVincularPorSku] = useState(true);
  const [subiendoImagenes, setSubiendoImagenes] = useState(false);
  const [imagenesSubidas, setImagenesSubidas] = useState([]);
  const [errorImagen, setErrorImagen] = useState('');
  const [urlCopiada, setUrlCopiada] = useState('');

  const [archivoExcel, setArchivoExcel] = useState(null);
  const [importandoExcel, setImportandoExcel] = useState(false);
  const [resultadoExcel, setResultadoExcel] = useState(null);
  const [errorExcel, setErrorExcel] = useState('');

  async function manejarLogout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.push('/admin/login');
    router.refresh();
  }

  function descargarPlantillaExcel() {
    const datosEjemplo = [
      {
        sku: 'PROD-001',
        nombre: 'Auriculares Inalambricos Pro',
        categoria: 'Audio',
        precio: 48500,
        stock: 15,
        descripcion: 'Cancelacion activa de ruido y estuche de carga USB-C',
        imagen_url: '',
        activo: 'SI',
      },
      {
        sku: 'PROD-002',
        nombre: 'Teclado Mecanico RGB 75%',
        categoria: 'Perifericos',
        precio: 72900,
        stock: 8,
        descripcion: 'Switches red lineales, cable desmontable y keycaps PBT',
        imagen_url: '',
        activo: 'SI',
      },
      {
        sku: 'PROD-003',
        nombre: 'Mouse Ergonomico Inalambrico',
        categoria: 'Perifericos',
        precio: 34200,
        stock: 20,
        descripcion: 'Sensor optico 16000 DPI y bateria recargable',
        imagen_url: '',
        activo: 'SI',
      },
    ];

    const hoja = XLSX.utils.json_to_sheet(datosEjemplo);
    hoja['!cols'] = [
      { wch: 14 },
      { wch: 32 },
      { wch: 18 },
      { wch: 12 },
      { wch: 10 },
      { wch: 45 },
      { wch: 45 },
      { wch: 10 },
    ];

    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, 'Productos');
    XLSX.writeFile(libro, 'plantilla-productos-tienda.xlsx');
  }

  async function manejarSubidaImagenes(e) {
    e.preventDefault();
    if (!archivosImagen || archivosImagen.length === 0) {
      setErrorImagen('Selecciona al menos una imagen (JPG, PNG, WEBP o AVIF).');
      return;
    }

    setSubiendoImagenes(true);
    setErrorImagen('');

    const nuevosResultados = [];

    for (const archivo of archivosImagen) {
      const formData = new FormData();
      formData.append('imagen', archivo);
      formData.append('vincularPorSku', String(vincularPorSku));

      try {
        const respuesta = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });

        if (respuesta.status === 401) {
          setSubiendoImagenes(false);
          router.push('/admin/login');
          return;
        }

        const textoRespuesta = await respuesta.text();
        let data;

        try {
          data = JSON.parse(textoRespuesta);
        } catch {
          throw new Error(
            `El servidor respondió con estado ${respuesta.status} (no JSON).`
          );
        }

        if (!respuesta.ok || !data.ok) {
          nuevosResultados.push({
            ok: false,
            nombreArchivo: archivo.name,
            error: data.error || `Error del servidor (estado ${respuesta.status}).`,
          });
        } else {
          nuevosResultados.push(data);
        }
      } catch (err) {
        nuevosResultados.push({
          ok: false,
          nombreArchivo: archivo.name,
          error: err.message || 'No se pudo conectar con /api/upload.',
        });
      }
    }

    setImagenesSubidas((prev) => [...nuevosResultados, ...prev]);
    setArchivosImagen([]);
    e.target.reset();
    setSubiendoImagenes(false);
    if (nuevosResultados.some((item) => item.ok && item.productoVinculado)) {
      router.refresh();
    }
  }

  async function copiarUrl(url) {
    try {
      await navigator.clipboard.writeText(url);
      setUrlCopiada(url);
      setTimeout(() => setUrlCopiada(''), 2500);
    } catch {
      setErrorImagen('No se pudo copiar automáticamente; selecciona la URL manualmente.');
    }
  }

  async function manejarImportacionExcel(e) {
    e.preventDefault();
    if (!archivoExcel) {
      setErrorExcel('Selecciona un archivo .xlsx antes de importar.');
      return;
    }

    setImportandoExcel(true);
    setErrorExcel('');
    setResultadoExcel(null);

    try {
      const formData = new FormData();
      formData.append('archivo', archivoExcel);

      const respuesta = await fetch('/api/importar', {
        method: 'POST',
        body: formData,
      });

      if (respuesta.status === 401) {
        router.push('/admin/login');
        return;
      }

      const textoRespuesta = await respuesta.text();
      let data;

      try {
        data = JSON.parse(textoRespuesta);
      } catch {
        throw new Error(
          `El servidor respondió con estado ${respuesta.status}.`
        );
      }

      if (!respuesta.ok || !data.ok) {
        setErrorExcel(data.error || `Error del servidor (estado ${respuesta.status}).`);
      } else {
        setResultadoExcel(data);
        setArchivoExcel(null);
        e.target.reset();
        router.refresh();
      }
    } catch (err) {
      setErrorExcel(err.message || 'Error de conexión al enviar el archivo Excel.');
    } finally {
      setImportandoExcel(false);
    }
  }

  return (
    <main className="contenedor">
      <header className="cabecera">
        <div>
          <h1>Panel Admin · Carga Masiva e Imágenes</h1>
          <p>Sesión protegida · Cloudinary + Importador Excel (.xlsx)</p>
        </div>

        <div className="acciones-cabecera">
          <Link href="/admin/ordenes" className="boton-secundario">
            Ver órdenes
          </Link>
          <Link href="/" className="boton-secundario">
            ← Ver Catálogo Público
          </Link>
          <button type="button" onClick={manejarLogout} className="boton-secundario boton-logout">
            Cerrar sesión
          </button>
        </div>
      </header>

      <div className="grid-admin">
        <section className="panel-card">
          <h2>1. Subir Imágenes a Cloudinary</h2>
          <p className="panel-subtitulo">
            Sube fotos de productos (máx. 4 MB cada una). Si nombras el archivo igual que el SKU
            (ej. <code>PROD-001.jpg</code>), se vinculará automáticamente al producto.
          </p>

          <form onSubmit={manejarSubidaImagenes} className="formulario-admin">
            <label className="campo-archivo">
              <span>Seleccionar imágenes (JPG, PNG, WEBP, AVIF)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                onChange={(e) => setArchivosImagen(Array.from(e.target.files || []))}
              />
            </label>

            <label className="checkbox-linea">
              <input
                type="checkbox"
                checked={vincularPorSku}
                onChange={(e) => setVincularPorSku(e.target.checked)}
              />
              <span>Asociar automáticamente si el nombre del archivo coincide con un SKU</span>
            </label>

            <button type="submit" className="boton-primario" disabled={subiendoImagenes}>
              {subiendoImagenes ? 'Subiendo a Cloudinary...' : 'Subir Imágenes'}
            </button>
          </form>

          {errorImagen && <p className="mensaje-error">{errorImagen}</p>}

          {imagenesSubidas.length > 0 && (
            <div className="lista-resultados">
              <h3>Imágenes procesadas</h3>
              {imagenesSubidas.map((item, idx) => (
                <div key={idx} className="item-upload">
                  {item.ok ? (
                    <>
                      <Image
                        src={item.url}
                        alt={item.nombreArchivo}
                        width={56}
                        height={56}
                        unoptimized
                        className="miniatura-upload"
                      />
                      <div className="info-upload">
                        <strong>{item.nombreArchivo}</strong>
                        {item.productoVinculado ? (
                          <span className="tag-vinculado">
                            Vinculada a {item.productoVinculado.sku} ({item.productoVinculado.nombre})
                          </span>
                        ) : (
                          <span className="tag-neutro">Sin SKU coincidente (URL lista para Excel)</span>
                        )}
                        <input type="text" readOnly value={item.url} className="input-url" />
                      </div>
                      <button
                        type="button"
                        onClick={() => copiarUrl(item.url)}
                        className="boton-secundario"
                      >
                        {urlCopiada === item.url ? '¡Copiada!' : 'Copiar URL'}
                      </button>
                    </>
                  ) : (
                    <div className="info-upload">
                      <strong>{item.nombreArchivo}</strong>
                      <span className="texto-error">{item.error}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel-card">
          <div className="cabecera-panel">
            <h2>2. Importar Catálogo desde Excel (.xlsx)</h2>
            <button
              type="button"
              onClick={descargarPlantillaExcel}
              className="boton-secundario"
            >
              Descargar Plantilla .xlsx
            </button>
          </div>

          <p className="panel-subtitulo">
            Columnas reconocidas: <code>sku</code>, <code>nombre</code>, <code>categoria</code>,{' '}
            <code>precio</code>, <code>stock</code>, <code>descripcion</code>,{' '}
            <code>imagen_url</code>, <code>activo</code>. Los SKU existentes se actualizan sin
            duplicarse.
          </p>

          <form onSubmit={manejarImportacionExcel} className="formulario-admin">
            <label className="campo-archivo">
              <span>Seleccionar archivo Excel (.xlsx)</span>
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={(e) => setArchivoExcel(e.target.files?.[0] || null)}
              />
            </label>

            <button type="submit" className="boton-primario" disabled={importandoExcel}>
              {importandoExcel ? 'Importando productos a Neon...' : 'Importar Productos desde Excel'}
            </button>
          </form>

          {errorExcel && <p className="mensaje-error">{errorExcel}</p>}

          {resultadoExcel && (
            <div className="resumen-excel">
              <h3>Resultado de la importación</h3>
              <div className="metricas-grid">
                <div className="metrica">
                  <span>Creados</span>
                  <strong>{resultadoExcel.resumen.creados}</strong>
                </div>
                <div className="metrica">
                  <span>Actualizados</span>
                  <strong>{resultadoExcel.resumen.actualizados}</strong>
                </div>
                <div className="metrica">
                  <span>Errores</span>
                  <strong>{resultadoExcel.resumen.errores}</strong>
                </div>
              </div>

              {resultadoExcel.detallesErrores.length > 0 && (
                <div className="lista-errores-excel">
                  <h4>Filas con observaciones:</h4>
                  <ul>
                    {resultadoExcel.detallesErrores.map((err, i) => (
                      <li key={i}>
                        Fila {err.fila} ({err.sku}): {err.motivo}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <ListaProductosAdmin
        productosIniciales={productosIniciales}
        errorProductos={errorProductos}
      />
    </main>
  );
}