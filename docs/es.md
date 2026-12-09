# Clipsal C-Bus

Controle sus luces e interruptores Clipsal C-Bus desde Gladys, en local, mediante **C-Gate** (el servidor Clipsal de su red C-Bus). Sin nube ni cuenta.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Clipsal C-Bus** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor.

## Configuración

Abra la pestaña **Configuración**:

- **Dirección de C-Gate**, **puerto de comandos** (20023) y **puerto de eventos** (20025): dónde se ejecuta C-Gate. C-Gate debe aceptar conexiones del equipo de Gladys.
- **Nombre del proyecto**, **red** (254) y **aplicación** (56 = iluminación): como en C-Bus Toolkit.
- **Grupos**: los grupos que crear, uno por línea o separados por `;`, escritos `GRUPO=Nombre`. Añada `=switch` para una carga solo encendido/apagado (relé): `1=Salón;2=Enchufe=switch`.

Guarde y use **Probar la conexión con C-Gate**.

## Uso

Cada grupo se convierte en un dispositivo: una luz (encendido/apagado y brillo) o un interruptor. Los comandos van a C-Gate y los cambios hechos en el bus (interruptores de pared, otras aplicaciones) llegan en tiempo real. Los niveles también se releen cada pocos minutos. El identificador externo procede de la dirección: renombrar un grupo conserva su historial.

## Escenas y paneles

- **Disparador** _Grupo C-Bus conmutado_: se emite al encender o apagar un grupo (filtro por grupo y estado). Variables: `group`, `state`, `level`.
- **Acción** _Ajustar un grupo C-Bus_: encender, apagar o regular (0-100 %).
- **Acción** _Apagar todos los grupos C-Bus_.
- **Widget** _Luces C-Bus_: estado en vivo de los grupos y un botón de apagar todo.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-clipsal-c-bus/issues).
