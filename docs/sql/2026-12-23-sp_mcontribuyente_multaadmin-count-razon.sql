-- 2026-12-23 · Rentas.sp_Mcontribuyente_MultasAdmin
--
-- Problema: el branch mscount (@busc=6) tenía el filtro de Razón Social
-- comentado, así que @tipo_busqueda='R' devolvía el total de todo el padrón
-- (86802) mientras msconsulta sí filtraba por nombres LIKE '%razon%'.
--
-- Cambio: se activa el mismo filtro R de msconsulta en mscount para que el
-- paginador y el total coincidan con las filas.
------------------------------------------------------------------------------

ALTER PROCEDURE [Rentas].[sp_Mcontribuyente_MultasAdmin]
@busc int = 0, @inicio int = 0, @final int = 0, @codigo varchar(7) = '', @id_pers char(2) = '', @id_docu char(2) = '', @num_doc varchar(11) = '', @nombres varchar(200) = '', @paterno varchar(50) = '', @materno varchar(50) = '', @id_dist char(3) = '', @tipourb char(2) = '', @des_urb varchar(150) = '', @tipovia char(2) = '', @des_via varchar(150) = '', @id_zona char(2) = '', @id_urba char(4) = '', @id_via char(13) = '', @referencia varchar(240) = '', @manzana char(10) = '', @lote char(14) = '', @sub_lote char(10) = '', @numero char(10) = '', @departam char(10) = '', @nestado int = 1, @operador char(10) = '', @estacion char(25) = '', @fech_ing datetime = '01/01/1900', @id_tipocontri varchar(2) = '', @id_subtipocontri varchar(2) = '', @id_motivo_actualizacion varchar(2) = '', @tipo_interior_id varchar(2) = '', @tipo_agrupamiento_id varchar(2) = '', @tipo_ingreso_id varchar(2) = '', @tipo_edificio_id varchar(2) = '', @tipo_busqueda char(1) = '', @razon varchar(200) = '', @letra1 char(10) = '', @numero2 char(10) = '', @piso char(2) = '', @letra2 char(10) = '', @nombre_ingreso varchar(150) = '', @nombre_agrupamiento varchar(150) = '', @nombre_edificio varchar(150) = '', @numero_interno char(2) = '', @letra_interno char(2) = ''
WITH EXEC AS CALLER
AS
if @busc=1 goto msinsert
if @busc=2 goto msupdate
if @busc=3 goto msdelete
if @busc=4 goto msselect
if @busc=5 goto msconsulta
if @busc=6 goto mscount
if @busc=7 goto msselecttipocontri
if @busc=8 goto msselecsubtipocontri
if @busc=9 goto msselectipoactualizacioncontri
if @busc=10 goto tipoInterior
if @busc=11 goto tipoEdificacion
if @busc=12 goto tipoIngreso
if @busc=13 goto tipoAgrupamiento
return

msinsert:
	begin transaction
	begin try
		IF NOT EXISTS(SELECT * FROM Rentas.Mcontribuyente WHERE RTRIM(LTRIM(NUM_DOC))=@num_doc)
		BEGIN
		select @codigo=cast(cast(conta as int)+1 as varchar) from dbo.t_conta where tabla='MCONTRIB'

		update dbo.t_conta set conta=@codigo where tabla='MCONTRIB'

		set @codigo=right('0000000'+rtrim(ltrim(@codigo)), 7)

		insert into Rentas.Mcontribuyente
		(
			codigo,id_pers,id_docu,num_doc,nombres,paterno,materno,id_dist,tipourb,des_urb,tipovia,des_via,
			id_zona,id_urba,id_via,referencia,manzana,lote,sub_lote,numero,departam,nestado,operador,estacion,fech_ing,id_tipocontri,id_subtipocontri,id_motivo_actualizacion,tipo_interior_id,letra1,numero2,letra2,
			tipo_agrupamiento_id,tipo_ingreso_id,tipo_edificio_id,piso,nombre_ingreso,nombre_agrupamiento,nombre_edificio,numero_interno,letra_interno
		) values (
			@codigo,@id_pers,@id_docu,@num_doc,@nombres,@paterno,@materno,@id_dist,@tipourb,@des_urb,@tipovia,@des_via,
			@id_zona,@id_urba,@id_via,@referencia,@manzana,@lote,@sub_lote,@numero,@departam,@nestado,@operador,@estacion,getdate(),@id_tipocontri,@id_subtipocontri,@id_motivo_actualizacion,@tipo_interior_id,@letra1,@numero2,@letra2,
			@tipo_agrupamiento_id,@tipo_ingreso_id,@tipo_edificio_id,@piso,@nombre_ingreso,@nombre_agrupamiento,@nombre_edificio,@numero_interno,@letra_interno
		)
		SELECT 'A'
		END
		ELSE
		SELECT 'B'
		
		commit transaction
	end try
	begin catch
		rollback transaction
	end catch
	return

msupdate:
if (select Acceso.fn_ver_acceso (@operador, '01.01.04')) > 0
begin
  declare @resultado int = 0    
    
  select @resultado = (
     iif(@id_pers <> id_pers,1,0)+ iif(@id_docu <>id_docu,1,0)+ iif(@num_doc <>num_doc,1,0)+ iif(@paterno <> paterno,1,0)+ iif(@materno <> materno,1,0)+iif(@nombres <> nombres,1,0)+
    iif(@id_dist <>id_dist,1,0) + iif(@tipourb <> tipourb,1,0)+iif(@des_urb <>des_urb,1,0)+iif(@tipovia <> tipovia,1,0)+iif(@des_via <> des_via,1,0)+iif(@id_zona <> id_zona,1,0)+
    iif(@id_urba <> id_urba,1,0)+iif(@id_via <> id_via,1,0)+iif(@referencia <> referencia,1,0)+iif(@manzana <> manzana,1,0)+iif(@lote <> lote,1,0)+iif(@sub_lote <>sub_lote,1,0)+
    iif(@numero <>numero,1,0)+iif(@departam <> departam,1,0)+iif(@id_tipocontri<> id_tipocontri,1,0)+iif(id_subtipocontri<>@id_subtipocontri,1,0)+iif(id_motivo_actualizacion<>@id_motivo_actualizacion,1,0)+
    iif(tipo_interior_id<>@tipo_interior_id,1,0)+iif(letra1<>@letra1,1,0)+iif(numero2<>@numero2,1,0)+iif(letra2<>@letra2,1,0)+iif(tipo_agrupamiento_id<>@tipo_agrupamiento_id,1,0)+
    iif(tipo_ingreso_id<>@tipo_ingreso_id,1,0)+iif(tipo_edificio_id<>@tipo_edificio_id,1,0)+iif(piso<>@piso,1,0)+iif(nombre_ingreso<>@nombre_ingreso,1,0)+iif(nombre_edificio<>@nombre_edificio,1,0)+
    iif(nombre_agrupamiento<>@nombre_agrupamiento,1,0)+iif(numero_interno<>@numero_interno,1,0)+iif(letra_interno<>@letra_interno,1,0))
  from rentas.mcontribuyente
  where codigo = @codigo
    
  if @resultado > 0
  begin
  	update Rentas.Mcontribuyente set id_pers=@id_pers,id_docu=@id_docu,num_doc=@num_doc,nombres=@nombres,
  		paterno=@paterno,materno=@materno,id_dist=@id_dist,tipourb=@tipourb,des_urb=@des_urb,tipovia=@tipovia,
  		des_via=@des_via,id_zona=@id_zona,id_urba=@id_urba,id_via=@id_via,referencia=@referencia,manzana=@manzana,
  		lote=@lote,sub_lote=@sub_lote,numero=@numero,departam=@departam,nestado=@nestado,operador=@operador,
  		estacion=@estacion,fech_ing=getdate(),id_tipocontri=@id_tipocontri,
      id_subtipocontri=@id_subtipocontri,id_motivo_actualizacion=@id_motivo_actualizacion,tipo_interior_id=@tipo_interior_id,letra1=@letra1,numero2=@numero2,letra2=@letra2,
  		tipo_agrupamiento_id=@tipo_agrupamiento_id,tipo_ingreso_id=@tipo_ingreso_id,tipo_edificio_id=@tipo_edificio_id,piso=@piso,nombre_ingreso=@nombre_ingreso,nombre_edificio=@nombre_edificio,
  		nombre_agrupamiento=@nombre_agrupamiento,numero_interno=@numero_interno,letra_interno=@letra_interno
  	where codigo=@codigo
  end
	SELECT 'A'
end
return

msdelete:
  update Rentas.Mcontribuyente set nestado=2 where codigo=@codigo    
return

msselect:
	select a.codigo,a.id_pers,a.id_docu,a.num_doc,a.nombres,a.paterno,a.materno,a.id_dist,a.tipourb,a.des_urb,a.tipovia,a.des_via
		,a.id_zona,a.id_urba,a.id_via,a.referencia,a.manzana,a.lote,a.sub_lote,a.numero,a.departam,a.nestado,a.operador,a.estacion
		,a.fech_ing,b.documento,d.codpos distrito,z.nombres zona,t.nombabr,m.nombres nombre_urba,v.nombre_via,a.id_tipocontri,a.id_subtipocontri
		,isnull(a.id_motivo_actualizacion,''),[telefono1],[anexo1][telefono2],[anexo2],[fax],[letra1],[numero2],[letra2],[tipo_interior_id]
    ,g.tipo_agrupamiento_id,i.tipo_ingreso_id,e.tipo_edificacion_id,a.nombre_edificio,a.nombre_ingreso,a.nombre_agrupamiento,a.piso,a.letra_interno,a.numero_interno
	from Rentas.Mcontribuyente a
	left join Contenedor.TblDocumen b on a.id_docu = b.id_doc
	left join Contenedor.TblDistrito d on a.id_dist = d.id_post
	left join Rentas.MZonas z on a.id_zona = z.id_zona
	left join Rentas.MCurba m on a.id_urba = m.id_urba
	left join Rentas.TblTipo_CP t on m.tipourb = t.tipourb
	left join Rentas.MVias v on a.id_via = v.cod_via
	left join Contenedor.TblTipoAgrupamiento g on a.tipo_agrupamiento_id=g.tipo_agrupamiento_id
	left join Contenedor.TblTipoIngreso	i on a.tipo_ingreso_id=i.tipo_ingreso_id
	left join Contenedor.TblTipoEdificacion e on a.tipo_edificio_id=e.tipo_edificacion_id
	where codigo=@codigo AND SUBSTRING(CODIGO,1,1) = '0'
return

--select * from Rentas.Mcontribuyente  where codigo=0419072
-- nombre_edificio  ,   nombre_ingreso ,  nombre_agrupamiento
--select * from Rentas.MContri_actualizacion
--select * from Contenedor.TblTipoEdificacion
--select * from Contenedor.TblDocumen

msconsulta:
	declare @SQL_string nvarchar(1500)
	declare @ParmDefinition nvarchar(500)

	declare @SQL_columns nvarchar(500)
	declare @SQL_order nvarchar(500)
	declare @SQL_inc nvarchar(500)
	declare @SQL_limits nvarchar(500)
	
	SET @ParmDefinition = N'@start int, @end int'

	SET @SQL_columns ='a.codigo,a.id_pers,a.id_docu,a.num_doc,a.nombres,a.paterno,a.materno,a.id_dist,a.tipourb,a.des_urb,a.tipovia
		,a.des_via,a.id_zona,a.id_urba,a.id_via,a.referencia,a.manzana,a.lote,a.sub_lote,a.numero,a.departam,a.nestado
		,a.operador,a.estacion,a.fech_ing,b.documento,c.codpos,g.tipo_detalle
		,CONCAT(Rentas.Getcantidad_predio(a.codigo),'' / '', Rentas.Getcantidad_vehiculo(a.codigo)) AS cabtidad
		,multa=Rentas.getMultaAdmin_contrib(a.codigo)'

	SET @SQL_inc = ' where codigo IS NOT NULL AND SUBSTRING(a.CODIGO,1,1) = ''0'' and a.nestado=1'

	if(@tipo_busqueda='C')
	begin
		if (len(ltrim(rtrim(@codigo)))>0)
			SET @SQL_inc = @SQL_inc + ' and codigo=''' + right('0000000'+@codigo,7) + ''''
	end
	if(@tipo_busqueda='N')
	begin
		if (len(ltrim(rtrim(@nombres)))>0  OR len(ltrim(rtrim(@paterno)))>0 OR len(ltrim(rtrim(@materno)))>0)
			SET @SQL_inc = @SQL_inc + ' and (nombres LIKE ''%' + @nombres + '%'' and paterno LIKE ''%' + @paterno + '%'' and materno LIKE ''%' + @materno + '%'')'	
	end
	if(@tipo_busqueda='D')
	begin
		if (len(ltrim(rtrim(@num_doc)))>0)
			SET @SQL_inc = @SQL_inc + ' and (num_doc LIKE ''%' + ltrim(rtrim(@num_doc)) + '%'')'
	end
	if(@tipo_busqueda='R')
	begin
		if (len(ltrim(rtrim(@razon)))>0)
			SET @SQL_inc = @SQL_inc + ' and (nombres LIKE ''%' + ltrim(rtrim(@razon)) + '%'')'
	end

	SET @SQL_order = ' order by codigo '
	
	SET @SQL_limits = ''
	if(@inicio<>'' AND @final<>'')
		SET @SQL_limits = ' WHERE ROW >= @start AND ROW <= @end'

	SET @SQL_string =
    N'SELECT * FROM ( select ' + @SQL_columns + ', ROW_NUMBER() OVER (' + @SQL_order + ') AS ROW from Rentas.Mcontribuyente a
	left join Contenedor.TblDocumen b on a.id_docu = b.id_doc left join Contenedor.TblDistrito c on c.id_post = a.id_dist 
    left join Contenedor.TblDocumen d on a.num_doc= d.id_doc left join Rentas.TblTipoContri g on a.id_tipocontri=g.id_tipocontri' + @SQL_inc + ') AS ALIAS ' + @SQL_limits

	EXECUTE sp_executesql @SQL_string, @ParmDefinition, @start=@inicio, @end=@final
	print @SQL_string
	return

mscount:
	SET @SQL_inc = ' WHERE codigo IS NOT NULL AND SUBSTRING(a.CODIGO,1,1) = ''0'' and a.nestado=1'

	if(@tipo_busqueda='C')
	begin
		if (len(ltrim(rtrim(@codigo)))>0)
			SET @SQL_inc = @SQL_inc + ' and codigo=''' + right('0000000'+@codigo,7)  + ''''
	end
	if(@tipo_busqueda='N')
	begin
		if (len(ltrim(rtrim(@nombres)))>0  OR len(ltrim(rtrim(@paterno)))>0 OR len(ltrim(rtrim(@materno)))>0)
			SET @SQL_inc = @SQL_inc + ' and (nombres LIKE ''%' + ltrim(rtrim(@nombres)) + '%'' and paterno LIKE ''%' + ltrim(rtrim(@paterno)) + '%'' and materno LIKE ''%' + ltrim(rtrim(@materno)) + '%'')'	
	end
	if(@tipo_busqueda='D')
	begin
		if (len(ltrim(rtrim(@num_doc)))>0)
			SET @SQL_inc = @SQL_inc + ' and (num_doc LIKE ''%' + ltrim(rtrim(@num_doc)) + '%'')'
	end
	if(@tipo_busqueda='R')
	begin
		if (len(ltrim(rtrim(@razon)))>0)
			SET @SQL_inc = @SQL_inc + ' and (nombres LIKE ''%' + ltrim(rtrim(@razon)) + '%'')'
	end
	SET @SQL_string =
    N'SELECT count(*) from Rentas.Mcontribuyente a
	left join Contenedor.TblDocumen b on a.id_docu = b.id_doc left join Contenedor.TblDistrito c on c.id_post = a.id_dist' + @SQL_inc

	EXECUTE sp_executesql @SQL_string
return

msselecttipocontri:
	select id_tipocontri,tipo_detalle from Rentas.TblTipoContri
return

--select * from Rentas.TblTipoContri
--select * from Rentas.TblSubTipoContri
--select * from Rentas.MContri_actualizacion

msselecsubtipocontri:         
	select id_subtipocontri,subtipo_detalle from Rentas.TblSubTipoContri where id_tipocontri=@id_tipocontri
return

msselectipoactualizacioncontri:         
	select motivo_actualizacion_id,descripcion from Rentas.MContri_actualizacion
return

tipoInterior:
	select tipo_interior_id,descripcion from Contenedor.TblTipoInterior 
return

-- agregado CASIMIRO--------------------------------------------------------
tipoEdificacion:
	select tipo_edificacion_id,descripcion from Contenedor.TblTipoEdificacion
return

tipoIngreso:
	select tipo_ingreso_id,descripcion from Contenedor.TblTipoIngreso
return

tipoAgrupamiento:
	select tipo_agrupamiento_id,descripcion from Contenedor.TblTipoAgrupamiento
return