# Casa Lino — catálogo de ropa

Sitio estático para GitHub Pages con catálogo público, carrito de compras, pedidos por WhatsApp y panel de administración protegido por Supabase Auth y Row Level Security (RLS).

## Requisitos

- Una cuenta gratuita de [Supabase](https://supabase.com/).
- Un repositorio público de GitHub para publicarlo con GitHub Pages.
- Un número de WhatsApp del negocio en formato internacional, sin `+`, espacios ni guiones.

## Configuración de Supabase

1. Crea un proyecto en Supabase y abre **SQL Editor**.
2. Ejecuta el contenido de `supabase-schema.sql`. El catálogo será público; las políticas RLS reservan las altas, cambios y eliminaciones a usuarios registrados en `public.admins`.
3. En **Authentication → Providers**, mantén habilitado Email y deshabilita el registro público. Crea la cuenta admin desde **Authentication → Users → Add user**.
4. Copia el UUID de esa cuenta y agrégalo desde SQL Editor:

   ```sql
   insert into public.admins (user_id)
   values ('UUID-DE-LA-CUENTA-ADMIN');
   ```

   Agrega solo cuentas de confianza a esta tabla. Los visitantes del catálogo no necesitan crear una cuenta.
5. En **Project Settings → API**, copia el Project URL y la clave `anon`/`publishable` (nunca uses `service_role` en el sitio).
6. Completa `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `WHATSAPP_NUMBER` en `config.js`. Para cambiar la moneda o el nombre que aparece en el pedido, modifica `CURRENCY` y `STORE_NAME`.
7. El administrador inicia sesión con la cuenta creada en el botón **Administrar**. Puede agregar, editar y eliminar productos. Para cada imagen usa una URL pública HTTPS.

La URL y la clave `anon` de Supabase se publican en el navegador por diseño. No son contraseñas: la protección de los datos depende de RLS y de no exponer nunca la clave `service_role`. No uses una contraseña compartida ni agregues claves privadas al repositorio.

## Publicar en GitHub Pages

1. Sube estos archivos a la rama principal del repositorio.
2. En GitHub abre **Settings → Pages**.
3. En **Build and deployment**, selecciona **Deploy from a branch**, elige la rama principal y la carpeta `/(root)`, y guarda.
4. GitHub mostrará la URL pública del sitio cuando termine el despliegue. Al ser una web estática con rutas relativas, funciona tanto en un dominio propio como en una URL de proyecto de GitHub Pages.

GitHub Pages puede alojar el catálogo y su interfaz, pero no ofrece servidor ni autenticación por sí solo. En este proyecto Supabase se encarga de autenticar a la cuenta admin y hacer cumplir los permisos de escritura en la base de datos. WhatsApp abre un mensaje preparado con los productos y el total; el cliente y el negocio confirman disponibilidad y pago directamente.
