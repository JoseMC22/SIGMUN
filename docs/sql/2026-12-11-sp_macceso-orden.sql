-- 2026-12-11 · Acceso.SP_MAcceso
--
-- Problema: Acceso.MAcceso tiene PK compuesta (id_acceso, orden). Las ramas
-- mselect (3), msupdate (2) y msdelete (4) filtraban solo por id_acceso, así
-- que con un código repetido en distinto orden (hoy: '02.03.01' en 'M' y 'O'):
--   * mselect devolvía 2 filas y la app abría la equivocada,
--   * msupdate actualizaba ambas filas y chocaba contra la PK,
--   * msdelete daba de baja ambas filas.
--
-- Cambios:
--   * Nuevo parámetro @orden_antiguo (default '', al final de la lista para no
--     desplazar los parámetros posicionales de llamadores legacy).
--   * mselect  : filtra por @orden cuando viene informado.
--   * msupdate : WHERE id_acceso = @acceso_antiguo AND orden = @orden_antiguo.
--   * msdelete : soft-delete solo la fila de @orden cuando viene informado.
--
-- Compatibilidad: todos los filtros nuevos son opcionales ('' = comportamiento
-- anterior), así que los llamadores existentes siguen funcionando sin cambios.

ALTER PROCEDURE [Acceso].[SP_MAcceso] @busc INT= 0, @inicio INT= 0, @final INT= 0,
                                       @acceso_antiguo VARCHAR(8)= '',
                                       @id_acceso VARCHAR(8)= '', @orden VARCHAR(8)= '',
                                       @menu VARCHAR(8)= '', @pantalla VARCHAR(8)= '', @nombre VARCHAR(150)= '',
                                       @id_objeto VARCHAR(50)= '', @icono VARCHAR(50)= '', @doform VARCHAR(50)= '',
                                       @nestado INT= 0, @operador VARCHAR(10)= '', @estacion VARCHAR(25)= '',
                                       @fech_ing DATETIME= '01/01/1900',
                                       @orden_antiguo VARCHAR(8)= ''
  WITH
  EXEC AS CALLER
AS
IF @busc = 1
  GOTO msinsert

IF @busc = 2
  GOTO msupdate

IF @busc = 3
  GOTO mselect

IF @busc = 4
  GOTO msdelete

IF @busc = 5
  GOTO msselected

IF @busc = 6
  GOTO mscount

IF @busc = 7
  GOTO msaccuser

IF @busc = 8
  GOTO mspadres

IF @busc = 9
  GOTO mshijos

RETURN

msinsert: --1
BEGIN
  INSERT INTO Acceso.MAcceso(id_acceso, orden, nombre, id_objeto, icono, doform, nestado, operador, estacion, fech_ing)
  VALUES      (@id_acceso, @orden, @nombre, @id_objeto, @icono, @doform, @nestado, @operador, @estacion, getdate())

  RETURN
END

msupdate: --2
BEGIN
  UPDATE Acceso.MAcceso
  SET    id_acceso = @id_acceso, orden = @orden, nombre = @nombre, id_objeto = @id_objeto, icono = @icono, doform = @doform,
         nestado = @nestado, operador = @operador, estacion = @estacion, fech_ing = getdate()
  WHERE  id_acceso = @acceso_antiguo
         AND (@orden_antiguo = '' OR orden = @orden_antiguo)

  RETURN
END

-----------------------------------------------------------------------------------------------------------------------------------------------
mselect: --3
BEGIN
  SELECT id_acceso, orden, nombre, id_objeto, icono, doform, nestado
  FROM   Acceso.MAcceso WITH(NOLOCK)
  WHERE  id_acceso = @id_acceso
         AND (@orden = '' OR orden = @orden)

  RETURN
END

-----------------------------------------------------------------------------------------------------------------------------------------------
msdelete: --4
BEGIN
--  DELETE FROM Acceso.MAcceso
--  WHERE       id_acceso = @id_acceso

  update Acceso.MAcceso set nestado=2
  where  id_acceso = @id_acceso
         AND (@orden = '' OR orden = @orden)

  RETURN
END

-----------------------------------------------------------------------------------------------------------------------------------------------
msselected: --5
BEGIN
  DECLARE @SQL_string NVARCHAR(1500)
  DECLARE @ParmDefinition NVARCHAR(1500)

  DECLARE @SQL_columns NVARCHAR(1500)
  DECLARE @SQL_order NVARCHAR(1500)
  DECLARE @SQL_inc NVARCHAR(1500)
  DECLARE @SQL_limits NVARCHAR(1500)

  SET @ParmDefinition = N'@start int, @end int'

  SET @SQL_columns    = 'id_acceso,orden,nombre,id_objeto,icono,doform,nestado'
  SET @SQL_inc        = ' where id_acceso IS NOT NULL '

  IF (@id_acceso <> '')
    BEGIN
      SET @SQL_inc = @SQL_inc + ' and id_acceso like ''%' + @id_acceso + '%'''
    END

  IF (@nombre <> '')
    BEGIN
      SET @SQL_inc = @SQL_inc + ' and nombre like ''%' + @nombre + '%'''
    END

  IF (@orden <> '')
    BEGIN
      SET @SQL_inc = @SQL_inc + ' and orden like ''%' + @orden + '%'''
    END

  IF (@menu <> '')
    BEGIN
      SET @SQL_inc = @SQL_inc + ' and left(id_acceso,2) = ''' + left(@menu, 2) + ''' and right(id_acceso,6)<>''.00.00'''
    END

  IF (@pantalla <> '')
    BEGIN
      SET @SQL_inc = @SQL_inc + ' and left(id_acceso,5) = ''' + left(@pantalla, 5) + ''' and right(id_acceso,3)<>''.00'''
    END

  SET @SQL_order      = ' order by id_acceso '

  SET @SQL_limits     = ''

  IF (@inicio <> '' AND @final <> '')
    BEGIN
      SET @SQL_limits = ' WHERE ROW >= @start AND ROW <= @end'
    END

  SET @SQL_string     = N'SELECT * FROM ( select ' + @SQL_columns + ', ROW_NUMBER() OVER (' + @SQL_order +
                        ') AS ROW from Acceso.MAcceso with(nolock)' + @SQL_inc + ') AS ALIAS ' + @SQL_limits

  EXECUTE sp_executesql @SQL_string, @ParmDefinition, @start = @inicio, @end = @final
  PRINT (@SQL_string)
  RETURN
END

----------------------------------------------------------------------------------------------------------------------------------------

mscount: --6
BEGIN
  SET @SQL_inc    = ' WHERE id_acceso IS NOT NULL '

  IF (@id_acceso <> '')
    BEGIN
      SET @SQL_inc = @SQL_inc + ' and id_acceso=''' + @id_acceso + ''''
    END

  IF (@nombre <> '')
    BEGIN
      SET @SQL_inc = @SQL_inc + ' and nombre like ''%' + @nombre + '%'''
    END

  IF (@orden <> '')
    BEGIN
      SET @SQL_inc = @SQL_inc + ' and orden like ''%' + @orden + '%'''
    END

  IF (@menu <> '')
    BEGIN
      SET @SQL_inc = @SQL_inc + ' and left(id_acceso,2) = ''' + left(@menu, 2) + ''' and right(id_acceso,6)<>''.00.00'''
    END

  IF (@pantalla <> '')
    BEGIN
      SET @SQL_inc = @SQL_inc + ' and left(id_acceso,5) = ''' + left(@pantalla, 5) + ''' and right(id_acceso,3)<>''.00'''
    END

  SET @SQL_string = N'SELECT count(*) from Acceso.MAcceso with(nolock)' + @SQL_inc

  EXECUTE sp_executesql @SQL_string
  PRINT (@SQL_string)
  RETURN
END

msaccuser: --7 exec [Acceso].[SP_MAcceso] @busc=7, @operador='rentas', @id_acceso='01.01.00', @orden='01.01.03'
BEGIN
  SELECT A.id_acceso, B.id_objeto, A.bacceso
  FROM   Acceso.MPerfil_acceso A WITH(NOLOCK)
         INNER JOIN Acceso.MAcceso B WITH(NOLOCK) ON B.id_acceso = A.id_acceso
         INNER JOIN Acceso.TblPerfil C WITH(NOLOCK) ON C.id_perfil = A.id_perfil
         INNER JOIN Acceso.TblUsuarios D WITH(NOLOCK) ON D.id_perfil = C.id_perfil
  WHERE  (B.id_objeto IS NOT NULL AND ltrim(rtrim(B.id_objeto)) <> '') AND D.vlogin = @operador AND left(A.id_acceso, 6) = left(@id_acceso, 6)
         AND (@orden = '' OR A.id_acceso = @orden)

  RETURN
END

mspadres: --8
BEGIN
  SELECT   id_acceso, id_acceso + ' - ' + nombre nommenu
  FROM     Acceso.MAcceso WITH(NOLOCK)
  WHERE    id_acceso LIKE '%.00.00' AND nestado = 1
  ORDER BY left(id_acceso, 2)

  RETURN
END

mshijos: --9
BEGIN
  SELECT id_acceso, id_acceso + ' - ' + nombre nommenu
  FROM   Acceso.MAcceso WITH(NOLOCK)
  WHERE  (right(id_acceso, 6) <> '.00.00') AND (right(id_acceso, 2) = '00') AND (@id_acceso = '' OR left(id_acceso, 2) = left(@id_acceso, 2)
         )

  RETURN
END
