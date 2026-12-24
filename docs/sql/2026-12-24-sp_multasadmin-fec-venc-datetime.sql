-- 2026-12-24 · Rentas.sp_multasadmin
--
-- fix: las ramas INSERT (busc=3 y el alta dentro de busc=4) insertaban en
-- Caja.MRecibos.fec_venc (datetime) usando convert(varchar(10), @fecha_multa, 103),
-- que produce dd/mm/yyyy. Con la conexion en us_english eso falla con dias > 12
-- y guarda dia/mes invertidos en dias <= 12. Se inserta el parametro datetime directo.
-------------------------------------------------------------------------------

ALTER proc [Rentas].[sp_multasadmin]

@busc int=1,
@inicio int='',
@final int='',

@codigo varchar(7)='',
@preimpreso varchar(20)='',
@anno_multa varchar(10)='',
@numero_multa varchar(15)='',-- + serie
@serie char(1)='A',
@fecha_multa datetime='01/01/1900',
@anno_area int='',
@infraccion varchar(50)='', -- codigo_area+tipo_infraccion+codigo_infraacion+codigo_adicional
@monto_multa numeric(10,2)=0,
@antecedente varchar(255)='',
@numero_notificacion int='',
@estado varchar(20)='',
@numero_recibo varchar(20)='',
@cta_cte varchar(20)='',  --anno_multa+obligacion_id
@cantidad varchar(20)='',
@codigo_autoridad_municipal varchar(10)='',
@codigo_area varchar(50)='',
@tipo_infraccion varchar(50)='',
@codigo_infraccion varchar(50)='',
@codigo_adicional varchar(50)='',
@base varchar(10)='',
@factor numeric(10,2)=0,
@fecha_notificacion datetime='01/01/1900',
@idrecibo int='',
@tipo varchar(10)='',
@tipo_rec varchar(10)='',
@glosa varchar(200)='',
@e_resolucion char(1)='',
@fech_notificacion2 datetime='',
@n_resolucion varchar(30)='',
@glosa_notificacion varchar(250)='',
--ingreso por primera vez
@operador varchar(20)='',
@estacion varchar(15)='',
--usuario que modifica
@usuario_id_mod varchar(20)='',
@fecha_mod datetime='',
@ip_mod varchar(15)='',
@estadomulta char(1)='1',
----GUARDIANIA
@t_vehiculo char(1)=''


AS
if @busc=1 goto msselec
if @busc=2 goto mscount
if @busc=3 goto msinsert
if @busc=4 goto mseditar
if @busc=5 goto selec_editar
if @busc=6 goto msdelete
if @busc=7 goto cmbAutoridadMunicipal
if @busc=8 goto cmbAreasMunicipales
if @busc=9 goto cmbEstado

msselec:  --   exec rentas.sp_multasadmin @busc='1' ,@codigo='0000001'        select * from ma_m_autoridad_municipal select * from ma_h_multa        
  begin  
	    
	 declare @SQL_string nvarchar(1500)  
	 declare @ParmDefinition nvarchar(1500)  
	  
	 declare @SQL_columns nvarchar(1500)  
	 declare @SQL_order nvarchar(1500)  
	 declare @SQL_inc nvarchar(1500)  
	 declare @SQL_limits nvarchar(1500)  
	   
	 SET @ParmDefinition = N'@start int, @end int' 
	 SET @SQL_columns =' ma.codigo, 	ma.preimpreso,ma.anno_multa,cast(ma.numero_multa as varchar)+'' ''+cast(ma.serie as varchar) as num_multa,convert(varchar(10),ma.fecha_multa,103) fecha_multa,ma.anno_area,
						ma.codigo_area+'' ''+cast(ma.tipo_infraccion as varchar)+'' ''+cast(ma.codigo_infraccion as varchar)+'' ''+cast(ma.codigo_adicional as varchar) as infraccion,
						ma.monto_multa,	ma.antecedente,	ma.numero_notificacion,ma.estado,ma.numero_recibo,isnull(cast(ma.anno_multa as varchar(20)),'''')+'' ''+isnull(cast(ma.obligacion_id as varchar(20)),'''') cta_cte,
						ma.cantidad,ma.codigo_autoridad_municipal,ma.base,descripcion_estado=substring((SELECT DESCRIPCION FROM ma_e_estado_multa WHERE CODIGO_ESTADO=ma.estado and codigo_tributo=2),1,1),
						ma.numero_multa,convert(varchar(10),ma.fecha_notificacion,103) as fecha_notificacion,descripcion_autoridad=(select descripcion from ma_m_autoridad_municipal where codigo_autoridad=ma.codigo_autoridad_municipal and anno_area=2017),
						ma.e_resolucion '  
	  
	 SET @SQL_inc = ' where ma.codigo='''+@codigo+''' and ma.estadomulta=''1'' '

	 SET @SQL_order = ' order by ma.numero_multa DESC '  
	   
	 SET @SQL_limits = ''  
	 /*if(@inicio<>'' AND @final<>'')  
	  SET @SQL_limits = ' WHERE ROW >= @start AND ROW <= @end '  */
	  
	 SET @SQL_string =  
		N'SELECT * FROM ( select ' + @SQL_columns + ', ROW_NUMBER() OVER (' + @SQL_order + ') 
		AS ROW from ma_h_multa ma ' + @SQL_inc + ') AS ALIAS ' + @SQL_limits  
	
	  PRINT  @SQL_string
	 
	 EXECUTE sp_executesql @SQL_string, @ParmDefinition, @start=@inicio, @end=@final   
	 return  
	 end  
	         
mscount: 
begin  
   SET @SQL_inc = ' where ma.codigo='''+@codigo+''' AND  ma.estadomulta=''1'' '
   SET @SQL_string = N'SELECT count(*) FROM ma_h_multa ma ' + @SQL_inc  
   print @SQL_string  
   EXECUTE sp_executesql @SQL_string  
		/*
			SELECT count(*) from ma_h_multa ma
			WHERE ma.codigo=@codigo
			and ma.estadomulta='1'
		*/
	return  
end  
  
msinsert:

	select @numero_multa=right('0000000'+cast(max(cast(numero_multa as int))+1 as varchar),10) from ma_h_multa

	if(@anno_area='')
	begin

		select @anno_area=anno_area from ma_m_tabla_general_infracciones a
		where a.codigo_area = @codigo_area and estado=1 and a.tipo_infraccion = @tipo_infraccion and codigo_infraccion=@codigo_infraccion
	end


	insert into ma_h_multa
	(
		codigo,	preimpreso,anno_multa,numero_multa,	serie,fecha_multa,anno_area,codigo_area,tipo_infraccion,codigo_infraccion,numero_licencia,
		codigo_adicional,monto_multa,antecedente,numero_notificacion,estado,factor,	numero_recibo,cantidad,	codigo_autoridad_municipal,
		base,fecha_notificacion,fech_ing,glosa,e_resolucion,fech_notificacion2,n_resolucion,glosa_notificacion,operador,estacion,estadomulta
	)
	values 
	(
		@codigo,@preimpreso,@anno_multa,@numero_multa,@serie,@fecha_multa,@anno_area,@codigo_area,@tipo_infraccion,@codigo_infraccion,@t_vehiculo,
		@codigo_adicional,@monto_multa,@antecedente,@numero_notificacion,@estado,@factor,@numero_recibo,@cantidad,@codigo_autoridad_municipal,
		@base,@fecha_notificacion,getdate(),@glosa,@e_resolucion,@fech_notificacion2,@n_resolucion,@glosa_notificacion,@operador,@estacion,@estadomulta
	)

	insert into caja.mrecibos
	(
		codigo,	anno,cod_pred,anexo,sub_anexo,tipo_docu,num_docu,tipo,tipo_rec,periodo,imp_insol,fact_reaj,imp_reaj,fact_mora,mora,costo_emis,observacion,
		estado,ubica,fec_venc,fec_pago,	num_ingr,operador,estacion,	fech_ing
	)

	values
	(
		right('0000000'+cast(cast(@codigo as int) as varchar(7)),7),@anno_multa,'','','','',@numero_multa,'90.29','90.31',	'01',@monto_multa,1.00,@monto_multa,0.00,0.00,0.00,
		'',	'0','EM',@fecha_multa,getdate(),'0','',	'',	getdate()
	)

	select @idrecibo=max(idrecibo) from caja.mrecibos where codigo=@codigo and anno=@anno_multa and num_docu=@numero_multa

	update ma_h_multa set numero_recibo=@idrecibo where codigo=@codigo and anno_multa=@anno_multa and numero_multa=@numero_multa
	
return

mseditar: 
	update ma_h_multa set 
		codigo=@codigo,
		preimpreso=@preimpreso,
		anno_multa=@anno_multa,
		numero_multa=@numero_multa,
		fecha_multa=@fecha_multa, --====>fecha a guardar
		anno_area=@anno_area,
		codigo_area=@codigo_area,
		tipo_infraccion=@tipo_infraccion,
		codigo_infraccion=@codigo_infraccion,
		codigo_adicional=@codigo_adicional,
		monto_multa=@monto_multa,
		antecedente=@antecedente,
		numero_notificacion=@numero_notificacion,
		estado=@estado,
		--numero_recibo=@numero_recibo,
		cantidad=@cantidad,
		codigo_autoridad_municipal=@codigo_autoridad_municipal,
		base=@base,
		factor=@factor,
		fecha_notificacion=@fecha_notificacion,
		glosa=@glosa,

		usuario_id_mod=@usuario_id_mod,
		fecha_mod=getdate(),
        ip_mod=@ip_mod,
		e_resolucion=@e_resolucion,
		fech_notificacion2=@fech_notificacion2,
		n_resolucion=@n_resolucion,
		glosa_notificacion=@glosa_notificacion,
		numero_licencia=@t_vehiculo
		
	where numero_multa=@numero_multa	
	
	if exists(select * from Caja.Mrecibos where codigo=@codigo and ANNO=@anno_multa and rtrim(ltrim(NUM_DOCU))=rtrim(ltrim(@numero_multa)))
	begin
	
		update Caja.Mrecibos 
			set imp_insol=@monto_multa,
				imp_reaj=@monto_multa,
				fec_venc=@fecha_multa
		where codigo=@codigo and ANNO=@anno_multa and rtrim(ltrim(NUM_DOCU))=rtrim(ltrim(@numero_multa))
				and estado='0' and SUBSTRING(UBICA,1,2)='EM'
	
	end
	else
	begin
		insert into caja.mrecibos
	(
		codigo,	anno,cod_pred,anexo,sub_anexo,tipo_docu,num_docu,tipo,tipo_rec,periodo,imp_insol,fact_reaj,imp_reaj,fact_mora,mora,costo_emis,observacion,
		estado,ubica,fec_venc,fec_pago,	num_ingr,operador,estacion,	fech_ing
	)

		values
		(
			right('0000000'+cast(cast(@codigo as int) as varchar(7)),7),@anno_multa,'','','','',@numero_multa,'90.29','90.31',	'01',@monto_multa,1.00,@monto_multa,0.00,0.00,0.00,
			'',	'0','EM',@fecha_notificacion,getdate(),'0','',	'',	getdate()
		)
	end
	
		
	select '1'
return

selec_editar:-- exec rentas.sp_multasadmin @busc='5',@numero_multa='0000035839'
	select					
		ma.codigo,
		ma.preimpreso,
		ma.anno_multa,
		ma.numero_multa,
		ma.serie,
		convert(varchar(10),ma.fecha_multa,103)fecha_multa,
		ma.anno_area,
		ma.codigo_area,
		ma.tipo_infraccion,
		ma.codigo_infraccion,
		ma.codigo_adicional,
		ma.monto_multa,
		ma.antecedente,
		ma.numero_notificacion,
		ma.estado,
		ma.numero_recibo,
		ma.anno_multa,
		ma.obligacion_id,
		ma.cantidad,--
		ma.codigo_autoridad_municipal,
		ma.base,
		ma.factor,
		convert(varchar(10),ma.fecha_notificacion,103) as fecha_notificacion,
		ma.glosa,
		ma.e_resolucion,
		convert(varchar(10),ma.fech_notificacion2,103) as fecha_notificacion2,
		ma.n_resolucion,
		ma.glosa_notificacion,
		tipo_infrac=(select monto_aplicacion 
					from ma_m_tabla_general_infracciones 
					where codigo_area=ma.codigo_area and 
							anno_area=ma.anno_area and 
							tipo_infraccion=ma.tipo_infraccion and 
							codigo_infraccion=ma.codigo_infraccion and 
							codigo_adicional=ma.codigo_adicional),
		t_vehiculo=isnull(ma.numero_licencia,'')
	
   from ma_h_multa ma   
   where numero_multa=@numero_multa and ma.codigo=@codigo
	--where numero_multa='0000035849' and ma.codigo='0000001'
return

msdelete:
	update ma_h_multa
	set estadomulta='0'
	where numero_multa=@numero_multa

	update caja.Mrecibos
	set estado='2'
	where codigo=@codigo
	and tipo='90.29'
	and tipo_rec='90.31'
	and num_docu=@numero_multa
	
--delete from ma_h_multa where numero_multa=@numero_multa
select '1'
return

cmbAutoridadMunicipal:
--select codigo_autoridad,codigo_area+'-'+descripcion from ma_m_autoridad_municipal 
--WHERE anno_area in('2011','2014') and 
--isnull(descripcion,'') <> ''   
--order by descripcion

SELECT codigo_autoridad,codigo_area+'-'+descripcion from ma_m_autoridad_municipal 
WHERE FLAG=1
order by descripcion


return

cmbAreasMunicipales:--primer combo

--select codigo_area+'*'+cast(anno_area as varchar) codigo ,codigo_area+' - '+descripcion descripcion,anno_area 
--from ma_m_areas_municipales Area 
--where anno_area in ('2011')

SELECT codigo_area codigo,codigo_area+' - '+descripcion descripcion FROM ma_m_areas_municipales
WHERE ESTADO=1

return

cmbEstado:
select codigo_estado,descripcion from ma_e_estado_multa 
return

-- select *from ma_h_multa		select * from caja.mrecibos
/*
SELECT * from ma_m_autoridad_municipal
SELECT * from ma_e_estado_multa
*/

/*
select * from contenedor.tiporec
90.29	tipo
90.31	tipo_rec
num_docu='num_mullta'
*/