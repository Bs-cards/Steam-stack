const DAY=86400000;
export function seedData(){
  let s=20261202;const rnd=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const L=[
    ['Arduino UNO R3','Microcontroladores',48000,32000,14,5,'Placa con ATmega328P para aprender electrónica y programación.'],
    ['ESP32 DevKit V1','Microcontroladores',36000,24000,12,4,'Microcontrolador con WiFi y Bluetooth.'],
    ['Sensor ultrasónico HC-SR04','Sensores',9500,5500,26,8,'Mide distancias de 2 a 400 cm.'],
    ['Servomotor SG90','Actuadores',11000,6500,3,8,'Micro servo de 180° para brazos y barreras.'],
    ['Protoboard 830 puntos','Prototipado',14000,8500,18,6,'Placa de pruebas sin soldadura.'],
    ['Jumpers macho-macho x40','Prototipado',8000,4500,22,8,'Cables de conexión para protoboard.'],
    ['LED 5mm rojo x10','Pasivos y LEDs',2500,1200,40,15,'Paquete de 10 LEDs rojos.'],
    ['Resistencias 220Ω x20','Pasivos y LEDs',2000,900,0,10,'Resistencias de 1/4 W.'],
    ['Módulo relé 5V','Actuadores',9000,5200,9,4,'Relé de un canal para cargas de 10 A.'],
    ['Sensor DHT11','Sensores',8500,4800,11,5,'Temperatura y humedad.'],
    ['Pantalla LCD 16x2 I2C','Pantallas',19000,12500,7,4,'Pantalla de texto con adaptador I2C.'],
    ['Motor DC con rueda','Actuadores',7500,4200,16,6,'Motorreductor amarillo con rueda.'],
    ['Driver L298N','Actuadores',14500,9000,5,4,'Puente H para dos motores DC.'],
    ['Batería 18650','Energía',16000,10500,4,6,'Celda recargable de 3.7 V.'],
    ['Pulsador 6mm x10','Pasivos y LEDs',3000,1400,30,10,'Pulsadores táctiles.'],
    ['Buzzer activo 5V','Actuadores',2500,1100,15,5,'Zumbador para alertas sonoras.'],
    ['Sensor PIR HC-SR501','Sensores',10500,6200,8,4,'Detector de movimiento infrarrojo.'],
    ['Kit de destornilladores precisión','Herramientas',22000,14000,6,2,'Juego de 24 piezas para electrónica.']
  ];
  const now=Date.now(),t0=now-31*DAY;
  const products=[],movements=[],sales=[],sold={};
  L.forEach((r,i)=>{products.push({id:'p'+(i+1),name:r[0],category:r[1],price:r[2],cost:r[3],stock:r[4],min:r[5],desc:r[6],image:'',createdAt:t0});sold['p'+(i+1)]=0});
  const weights=[8,6,7,9,5,6,4,5,3,4,3,5,4,5,3,2,3,1];
  const pool=[];weights.forEach((w,i)=>{for(let k=0;k<w;k++)pool.push(i)});
  let n=0;
  for(let d=29;d>=0;d--){
    const c=Math.floor(rnd()*3.2);
    for(let k=0;k<c;k++){
      const items=[],used=new Set();const m=1+Math.floor(rnd()*3);
      for(let j=0;j<m;j++){const pi=pool[Math.floor(rnd()*pool.length)];if(used.has(pi))continue;used.add(pi);
        const p=products[pi],q=1+Math.floor(rnd()*3);items.push({productId:p.id,name:p.name,qty:q,price:p.price});sold[p.id]+=q}
      const ts=now-d*DAY-Math.floor(rnd()*8*3600000)-3600000;n++;
      const total=items.reduce((a,i)=>a+i.qty*i.price,0);
      const sid='s'+n;sales.push({id:sid,ts,customer:['Estudiante','Padre de familia','Docente','Estudiante'][Math.floor(rnd()*4)],items,total});
      items.forEach((it,j)=>movements.push({id:'m'+sid+j,productId:it.productId,productName:it.name,type:'venta',delta:-it.qty,note:'Venta '+sid,ts}));
    }
  }
  products.forEach(p=>movements.push({id:'min'+p.id,productId:p.id,productName:p.name,type:'entrada',delta:p.stock+sold[p.id],note:'Inventario inicial',ts:t0}));
  movements.push({id:'maj1',productId:'p7',productName:L[6][0],type:'ajuste',delta:-2,note:'Daño: LEDs quemados en práctica',ts:now-6*DAY});
  return {products,movements,sales};
}
