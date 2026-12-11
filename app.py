# -*- coding: utf-8 -*-
"""Interfaz gráfica (tkinter) del autorrelleno de licencias. Un expediente a la vez, sin conexión a internet."""
import json
import os
import sys
import tkinter as tk
from tkinter import filedialog, messagebox, ttk

import llenador as L
from extractor_pdf import advertencias, extraer

TIPOS = {"1": "1 - Profesional", "2": "2 - Especialista", "3": "3 - Auxiliar", "4": "4 - Mantenimiento", "5": "5 - OSR"}


class App(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("Autorrelleno de Licencias Ocupacionales")
        self.geometry("900x640")
        self.pref = L.cargar_json("preferencias.json", {"oficina": "OTQ",
                                                        "plantillas": os.path.join(L.BASE, "plantillas"),
                                                        "salida": os.path.join(L.BASE, "salida")})
        # Si las carpetas guardadas no existen en este equipo, volver a las de la carpeta del programa
        for clave, defecto in (("plantillas", "plantillas"), ("salida", "salida")):
            if not os.path.isdir(os.path.dirname(self.pref.get(clave) or "") or "/nada") or \
               (clave == "plantillas" and not os.path.isdir(self.pref.get(clave) or "")):
                self.pref[clave] = os.path.join(L.BASE, defecto)
        self.datos, self.pdf, self.resultado = {}, None, None
        self.v_pdf, self.v_foto = tk.StringVar(), tk.StringVar()
        self.v_tipo, self.v_ofi = tk.StringVar(), tk.StringVar(value=self.pref.get("oficina", "OTQ"))
        self._ui()

    def _ui(self):
        f = ttk.Frame(self, padding=8)
        f.pack(fill="x")
        for i, (txt, var, cmd) in enumerate([("PDF de la solicitud:", self.v_pdf, self.elegir_pdf),
                                             ("Fotografía:", self.v_foto, self.elegir_foto)]):
            ttk.Label(f, text=txt).grid(row=i, column=0, sticky="w")
            ttk.Entry(f, textvariable=var, width=85).grid(row=i, column=1, padx=4)
            ttk.Button(f, text="Seleccionar...", command=cmd).grid(row=i, column=2)
        g = ttk.Frame(self, padding=(8, 0))
        g.pack(fill="x")
        ttk.Label(g, text="Tipo de formato:").pack(side="left")
        ttk.Combobox(g, textvariable=self.v_tipo, values=list(TIPOS.values()), state="readonly", width=20).pack(side="left", padx=4)
        ttk.Label(g, text="Oficina:").pack(side="left", padx=(12, 0))
        cb = ttk.Combobox(g, textvariable=self.v_ofi, values=["OTC", "OTG", "OTQ"], state="readonly", width=6)
        cb.pack(side="left", padx=4)
        cb.bind("<<ComboboxSelected>>", lambda e: self._guardar_pref())
        ttk.Button(g, text="Carpeta de plantillas...", command=lambda: self._carpeta("plantillas")).pack(side="left", padx=4)
        ttk.Button(g, text="Carpeta de salida...", command=lambda: self._carpeta("salida")).pack(side="left")

        ttk.Label(self, text="Datos extraídos (doble clic para corregir antes de llenar):", padding=(8, 6, 8, 0)).pack(anchor="w")
        tf = ttk.Frame(self, padding=(8, 0))
        tf.pack(fill="both", expand=True)
        self.tabla = ttk.Treeview(tf, columns=("campo", "valor"), show="headings")
        self.tabla.heading("campo", text="Campo")
        self.tabla.heading("valor", text="Valor")
        self.tabla.column("campo", width=230, stretch=False)
        sb = ttk.Scrollbar(tf, command=self.tabla.yview)
        self.tabla.configure(yscrollcommand=sb.set)
        self.tabla.pack(side="left", fill="both", expand=True)
        sb.pack(side="right", fill="y")
        self.tabla.bind("<Double-1>", self.editar)

        ttk.Label(self, text="Advertencias:", padding=(8, 4, 8, 0)).pack(anchor="w")
        self.txt = tk.Text(self, height=7, fg="#a00000", wrap="word")
        self.txt.pack(fill="x", padx=8)
        b = ttk.Frame(self, padding=8)
        b.pack(fill="x")
        ttk.Button(b, text="Llenar Excel", command=self.llenar).pack(side="left")
        ttk.Button(b, text="Abrir resultado", command=self.abrir).pack(side="left", padx=6)
        ttk.Button(b, text="Abrir carpeta de salida", command=lambda: self._abrir_ruta(self.pref["salida"])).pack(side="left")

    # ---------------------------------------------------------------- acciones
    def elegir_pdf(self):
        r = filedialog.askopenfilename(title="Seleccione el PDF de la solicitud", filetypes=[("PDF", "*.pdf")])
        if not r:
            return
        try:
            self.datos = extraer(r)
        except Exception as e:
            messagebox.showerror("Error", f"No se pudo leer el PDF:\n{e}")
            return
        self.pdf = r
        self.v_pdf.set(r)
        t = L.tipo_desde_pdf(self.datos)
        self.v_tipo.set(TIPOS.get(t, ""))
        foto = L.buscar_foto(r, self.datos)
        self.v_foto.set(foto or "")
        self._mostrar()
        av = advertencias(self.datos)
        if not t:
            av.insert(0, f"No se reconoce el Tipo de Licencia '{self.datos.get('tipo_licencia', '')}': elija el formato manualmente")
        if not foto:
            av.append(f"No se encontró la foto '{self.datos.get('foto_archivo', '')}' en la carpeta del PDF: selecciónela manualmente")
        self._avisos(av)

    def elegir_foto(self):
        r = filedialog.askopenfilename(title="Seleccione la fotografía", filetypes=[("Imágenes", "*.jpg *.jpeg *.png *.bmp")])
        if r:
            self.v_foto.set(r)

    def _mostrar(self):
        self.tabla.delete(*self.tabla.get_children())
        for k, v in self.datos.items():
            texto = json.dumps(v, ensure_ascii=False) if isinstance(v, list) else str(v)
            self.tabla.insert("", "end", iid=k, values=(k, texto))

    def editar(self, ev):
        iid = self.tabla.identify_row(ev.y)
        if not iid:
            return
        x, y, w, h = self.tabla.bbox(iid, "valor")
        e = ttk.Entry(self.tabla)
        e.insert(0, self.tabla.set(iid, "valor"))
        e.place(x=x, y=y, width=w, height=h)
        e.focus()

        def fin(_=None):
            val = e.get()
            try:
                self.datos[iid] = json.loads(val) if isinstance(self.datos.get(iid), list) else val
            except ValueError:
                messagebox.showwarning("Valor no válido", "Las listas deben mantener el formato [ {...} ]")
                e.destroy()
                return
            self.tabla.set(iid, "valor", val)
            e.destroy()
        e.bind("<Return>", fin)
        e.bind("<FocusOut>", fin)
        e.bind("<Escape>", lambda _: e.destroy())

    def llenar(self):
        if not self.datos:
            messagebox.showwarning("Falta PDF", "Seleccione primero el PDF de la solicitud")
            return
        tipo = self.v_tipo.get()[:1]
        if not tipo:
            messagebox.showwarning("Falta tipo", "Elija el tipo de formato")
            return
        foto = self.v_foto.get() or None
        if foto and not os.path.exists(foto):
            messagebox.showwarning("Foto", "La fotografía indicada no existe")
            return
        self._guardar_pref()
        self.config(cursor="watch")
        self.update()
        try:
            self.resultado, av = L.llenar(self.datos, tipo, self.v_ofi.get(), self.pref["plantillas"],
                                          self.pref["salida"], foto=foto)
        except Exception as e:
            messagebox.showerror("Error al llenar", str(e))
            return
        finally:
            self.config(cursor="")
        self._avisos(advertencias(self.datos) + av)
        messagebox.showinfo("Listo", f"Archivo generado:\n{self.resultado}\n\nVerifique los datos antes de imprimir.")

    def abrir(self):
        if self.resultado and os.path.exists(self.resultado):
            self._abrir_ruta(self.resultado)
        else:
            messagebox.showinfo("Sin resultado", "Aún no se ha generado ningún archivo")

    # ---------------------------------------------------------------- utilidades
    def _abrir_ruta(self, ruta):
        os.makedirs(ruta, exist_ok=True) if not os.path.splitext(ruta)[1] else None
        if sys.platform.startswith("win"):
            os.startfile(ruta)
        elif sys.platform == "darwin":
            import subprocess
            subprocess.Popen(["open", ruta])
        else:
            import subprocess
            subprocess.Popen(["xdg-open", ruta])

    def _carpeta(self, clave):
        r = filedialog.askdirectory(initialdir=self.pref.get(clave))
        if r:
            self.pref[clave] = r
            self._guardar_pref()

    def _guardar_pref(self):
        self.pref["oficina"] = self.v_ofi.get()
        L.guardar_preferencias(self.pref)

    def _avisos(self, lista):
        self.txt.delete("1.0", "end")
        self.txt.insert("end", "\n".join("• " + a for a in lista) or "Sin advertencias")


if __name__ == "__main__":
    App().mainloop()
