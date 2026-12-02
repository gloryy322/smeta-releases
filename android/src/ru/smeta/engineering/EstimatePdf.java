package ru.smeta.engineering;

import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.graphics.pdf.PdfDocument;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InterruptedIOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Native A4 export. No WebView print lifecycle or external print service is required. */
final class EstimatePdf {
    private static final int WIDTH=595,HEIGHT=842;
    private static final float LEFT=37,RIGHT=558,BOTTOM=803,LEADING=12;
    private static final int INK=Color.rgb(34,38,34),APPROX_RED=Color.rgb(211,47,47);
    private int GREEN,LINE,PALE,LIGHT;
    private final PdfDocument document=new PdfDocument();
    private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
    private final NumberFormat currency=NumberFormat.getCurrencyInstance(new Locale("ru","RU"));
    private final float[] xs={LEFT,LEFT+25,RIGHT-216,RIGHT-173,RIGHT-132,RIGHT-68,RIGHT};
    private PdfDocument.Page page;
    private Canvas canvas;
    private float y;
    private int pageNumber;
    private String objectTitle;

    private EstimatePdf(){currency.setCurrency(java.util.Currency.getInstance("RUB"));currency.setMaximumFractionDigits(0);currency.setRoundingMode(RoundingMode.HALF_UP);}
    static void write(String json,File output) throws Exception {
        EstimatePdf renderer=new EstimatePdf();
        try{JSONObject data=new JSONObject(json);renderer.setAccent(data.optInt("pdfAccentHue",135));renderer.render(data);renderer.finishPage();try(FileOutputStream stream=new FileOutputStream(output)){renderer.document.writeTo(stream);}}finally{if(renderer.page!=null)renderer.document.finishPage(renderer.page);renderer.document.close();}
    }
    private void setAccent(int hue){float h=(hue>=0&&hue<360)?hue:135;GREEN=Color.HSVToColor(new float[]{h,.40f,.40f});LINE=Color.HSVToColor(new float[]{h,.18f,.80f});PALE=Color.HSVToColor(new float[]{h,.18f,.92f});LIGHT=Color.HSVToColor(new float[]{h,.09f,.96f});}
    private void font(float size,boolean bold,int color){paint.setStyle(Paint.Style.FILL);paint.setColor(color);paint.setTypeface(bold?Typeface.create("sans-serif",Typeface.BOLD):Typeface.create("sans-serif",Typeface.NORMAL));paint.setTextSize(size);}
    private void box(float l,float t,float r,float b,int fill,int border){paint.setStyle(Paint.Style.FILL);paint.setColor(fill);canvas.drawRect(l,t,r,b,paint);paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(.6f);paint.setColor(border);canvas.drawRect(l,t,r,b,paint);paint.setStyle(Paint.Style.FILL);}
    private void roundBox(float l,float t,float r,float b,float radius,int fill){paint.setStyle(Paint.Style.FILL);paint.setColor(fill);canvas.drawRoundRect(l,t,r,b,radius,radius,paint);}
    private void metaIcon(int type,float x,float top){
        paint.setColor(Color.WHITE);paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(1.1f);
        if(type==0){Path p=new Path();p.moveTo(x,top+8);p.lineTo(x+7,top+2);p.lineTo(x+14,top+8);canvas.drawPath(p,paint);canvas.drawRect(x+2,top+7,x+12,top+15,paint);canvas.drawRect(x+6,top+10,x+9,top+15,paint);}
        else if(type==1){canvas.drawCircle(x+7,top+5,3,paint);canvas.drawArc(x+1,top+9,x+13,top+21,180,180,false,paint);}
        else{canvas.drawRoundRect(x+1,top+3,x+13,top+15,1.5f,1.5f,paint);canvas.drawLine(x+1,top+7,x+13,top+7,paint);canvas.drawLine(x+4,top+1,x+4,top+5,paint);canvas.drawLine(x+10,top+1,x+10,top+5,paint);}
        paint.setStyle(Paint.Style.FILL);
    }
    private void printHeader(JSONObject estimate) throws IOException {
        String title=estimate.optString("parentEstimateId", "").isEmpty()?"Смета на выполнение работ":"Дополнительные работы";
        String[] labels={"Объект","Заказчик","Дата"};String[] values={objectTitle,estimate.optString("customer","—"),new SimpleDateFormat("dd.MM.yyyy",new Locale("ru","RU")).format(new Date())};
        String address=estimate.optString("address","").trim();float[] lefts={LEFT+16,LEFT+190,LEFT+355};float[] widths={153,144,150};
        List<List<String>> metadata=new ArrayList<>();font(9,false,Color.WHITE);int maxLines=1;for(int i=0;i<3;i++){List<String> lines=wrap(values[i].isEmpty()?"—":values[i],widths[i]-22);metadata.add(lines);maxLines=Math.max(maxLines,lines.size());}
        List<String> addressLines=address.isEmpty()?new ArrayList<String>():wrap("Адрес: "+address,RIGHT-LEFT-32);float height=70+maxLines*12+(addressLines.isEmpty()?0:10+addressLines.size()*12);
        if(height>390){roundBox(LEFT,y,RIGHT,y+53,12,GREEN);font(18,true,Color.WHITE);canvas.drawText(title,LEFT+16,y+32,paint);y+=66;for(int i=0;i<3;i++)paragraph(labels[i]+": "+values[i],9.5f,false,INK,2);if(!address.isEmpty())paragraph("Адрес: "+address,9.5f,false,INK,2);y+=10;return;}
        roundBox(LEFT,y,RIGHT,y+height,12,GREEN);font(18,true,Color.WHITE);canvas.drawText(title,LEFT+16,y+28,paint);
        for(int i=0;i<3;i++){float x=lefts[i];if(i>0){paint.setColor(0x77ffffff);paint.setStrokeWidth(.6f);canvas.drawLine(x-10,y+43,x-10,y+height-13,paint);}float shift=(maxLines-metadata.get(i).size())*6;metaIcon(i,x,y+47+shift);font(7.5f,false,Color.WHITE);canvas.drawText(labels[i],x+20,y+52+shift,paint);font(9,true,Color.WHITE);float baseline=y+65+shift;for(String line:metadata.get(i)){canvas.drawText(line,x+20,baseline,paint);baseline+=12;}}
        if(!addressLines.isEmpty()){font(8.5f,false,Color.WHITE);float baseline=y+78+maxLines*12;for(String line:addressLines){canvas.drawText(line,LEFT+16,baseline,paint);baseline+=12;}}y+=height+20;
    }
    private void rule(float top){paint.setColor(LINE);paint.setStrokeWidth(.5f);canvas.drawLine(LEFT,top,RIGHT,top,paint);}
    private void finishPage(){if(page==null)return;font(8,false,Color.rgb(110,123,103));String footer="Страница "+pageNumber;canvas.drawText(footer,RIGHT-paint.measureText(footer),823,paint);document.finishPage(page);page=null;}
    private void newPage() throws IOException {
        if(Thread.currentThread().isInterrupted())throw new InterruptedIOException();
        finishPage();page=document.startPage(new PdfDocument.PageInfo.Builder(WIDTH,HEIGHT,++pageNumber).create());canvas=page.getCanvas();canvas.drawColor(Color.WHITE);y=38;
        if(pageNumber>1){font(9,true,GREEN);String title="Смета · "+objectTitle;List<String> lines=wrap(title,RIGHT-LEFT);canvas.drawText(lines.get(0),LEFT,y,paint);y+=13;rule(y);y+=18;}
    }
    private List<String> wrap(String text,float width){
        List<String> result=new ArrayList<>();
        for(String paragraph:text.replace('\r',' ').split("\n",-1)){
            String rest=paragraph.trim();if(rest.isEmpty()){result.add("");continue;}
            while(!rest.isEmpty()){
                int count=paint.breakText(rest,true,width,null);if(count>=rest.length()){result.add(rest);break;}if(count<1)count=1;
                if(count<rest.length()&&Character.isLowSurrogate(rest.charAt(count)))count--;
                int space=rest.lastIndexOf(' ',count);if(space>0)count=space;
                if(count<1)count=Math.min(2,rest.length());result.add(rest.substring(0,count));rest=rest.substring(count).trim();
            }
        }
        if(result.isEmpty())result.add("");return result;
    }
    private void paragraph(String text,float size,boolean bold,int color,float after) throws IOException {
        font(size,bold,color);List<String> lines=wrap(text,RIGHT-LEFT);float lead=size*1.4f;
        for(String line:lines){if(y+lead>BOTTOM)newPage();font(size,bold,color);canvas.drawText(line,LEFT,y+size,paint);y+=lead;}y+=after;
    }
    private String money(double n){return currency.format(n);}
    private static double lineTotal(JSONObject line){return Math.round(line.optDouble("qty")*line.optDouble("price")*100d)/100d;}
    private static String quantity(JSONObject line){return BigDecimal.valueOf(line.optDouble("qty")).stripTrailingZeros().toPlainString().replace('.',',');}
    private void right(String text,float l,float r,float baseline,float size,boolean bold){font(size,bold,INK);float max=r-l-10;float measured=paint.measureText(text);if(measured>max)paint.setTextSize(Math.max(5,size*max/measured));canvas.drawText(text,r-5-paint.measureText(text),baseline,paint);}
    private void sectionIcon(String name,float x,float top){paint.setColor(GREEN);paint.setStyle(Paint.Style.STROKE);paint.setStrokeWidth(1.4f);Path p=new Path();if(name.equals("Водоснабжение")){p.moveTo(x+7,top);p.cubicTo(x+4,top+4,x+1,top+7,x+1,top+10);p.cubicTo(x+1,top+18,x+13,top+18,x+13,top+10);p.cubicTo(x+13,top+7,x+10,top+4,x+7,top);p.close();canvas.drawPath(p,paint);}else if(name.equals("Канализация")){p.moveTo(x+2,top+1);p.lineTo(x+2,top+9);p.cubicTo(x+2,top+17,x+13,top+17,x+13,top+9);p.lineTo(x+13,top+6);canvas.drawPath(p,paint);}else{canvas.drawCircle(x+7,top+8,6,paint);canvas.drawLine(x+4,top+8,x+10,top+8,paint);canvas.drawLine(x+7,top+5,x+7,top+11,paint);}paint.setStyle(Paint.Style.FILL);}
    private void sectionHeader(String name,int index,boolean continued) {
        font(12,true,GREEN);List<String> title=wrap(index+". "+name+(continued?" (продолжение)":""),RIGHT-LEFT-45);float h=title.size()*15+16;
        roundBox(LEFT,y,RIGHT,y+h,8,PALE);
        font(12,true,GREEN);float baseline=y+19;for(String text:title){canvas.drawText(text,LEFT+12,baseline,paint);baseline+=15;}y+=h;
        y+=10;roundBox(LEFT,y,RIGHT,y+25,6,LIGHT);font(8,true,GREEN);String[] labels={"№","Наименование работы","Кол-во","Ед. изм.","Цена, ₽","Сумма, ₽"};
        for(int i=0;i<labels.length;i++){if(i==2||i>=4)right(labels[i],xs[i],xs[i+1],y+16,8,true);else canvas.drawText(labels[i],xs[i]+5,y+16,paint);}y+=25;
    }
    private void row(JSONObject item,int number,String section,int sectionIndex) throws IOException {
        if(Thread.currentThread().isInterrupted())throw new InterruptedIOException();
        boolean isApprox=item.optBoolean("approximate");
        font(9,false,INK);String condition=item.optString("conditionName", "").trim();String name=item.optString("name")+(condition.isEmpty()?"":" — "+condition)+(isApprox?" **":"");List<String> lines=wrap(name,xs[2]-xs[1]-12);int nameLines=lines.size();String comment=item.optString("comment","").trim();if(!comment.isEmpty()){lines.add("");lines.addAll(wrap("Примечание: "+comment,xs[2]-xs[1]-12));}int offset=0;
        while(offset<lines.size()){
            if(y+28>BOTTOM){newPage();sectionHeader(section,sectionIndex,true);}
            int available=Math.max(1,(int)((BOTTOM-y-12)/LEADING));int count=Math.min(lines.size()-offset,available);float h=Math.max(28,count*LEADING+12);
            paint.setColor(LINE);paint.setStrokeWidth(.5f);canvas.drawLine(LEFT,y+h,RIGHT,y+h,paint);font(8,false,GREEN);canvas.drawText(String.valueOf(number),xs[0]+7,y+17,paint);
            for(int i=0;i<count;i++){int lineIdx=offset+i;boolean isComment=lineIdx>=nameLines;String line=lines.get(lineIdx);float baseY=y+16+i*LEADING;font(isComment?8.5f:9,false,isComment?GREEN:INK);if(isComment)paint.setTypeface(Typeface.create("sans-serif",Typeface.ITALIC));if(!isComment&&isApprox&&lineIdx==nameLines-1&&line.endsWith("**")){String prefix=line.substring(0,line.length()-2);canvas.drawText(prefix,xs[1]+6,baseY,paint);float pw=paint.measureText(prefix);font(9,true,APPROX_RED);canvas.drawText("**",xs[1]+6+pw,baseY,paint);}else{canvas.drawText(line,xs[1]+6,baseY,paint);}}
            if(offset==0){right(quantity(item),xs[2],xs[3],y+17,9,false);font(8.5f,false,INK);String unit=item.optString("unit");float measured=paint.measureText(unit);if(measured>xs[4]-xs[3]-8)paint.setTextSize(Math.max(5,8.5f*(xs[4]-xs[3]-8)/measured));canvas.drawText(unit,xs[3]+4,y+17,paint);right(money(item.optDouble("price")),xs[4],xs[5],y+17,9,false);right(money(lineTotal(item)),xs[5],xs[6],y+17,9,false);}
            offset+=count;y+=h;
            if(offset<lines.size()){newPage();sectionHeader(section,sectionIndex,true);}
        }
    }
    private void subtotal(String name,double amount,int index) throws IOException {
        font(9,true,GREEN);String label="Итого по разделу «"+name+"»";List<String> wrapped=wrap(label,xs[5]-LEFT-12);float height=31+(wrapped.size()-1)*12;
        if(y+height+9>BOTTOM){newPage();sectionHeader(name,index,true);}
        y+=9;roundBox(LEFT,y,RIGHT,y+height,6,PALE);font(9,true,GREEN);for(int i=0;i<wrapped.size();i++)canvas.drawText(wrapped.get(i),LEFT+7,y+19+i*12,paint);right(money(amount),xs[5],RIGHT,y+19,10,true);y+=height+18;
    }
    private void render(JSONObject estimate) throws Exception {
        objectTitle=estimate.optString("title","Смета");newPage();
        printHeader(estimate);
        LinkedHashMap<String,List<JSONObject>> groups=new LinkedHashMap<>();JSONArray order=estimate.optJSONArray("sectionOrder");if(order!=null)for(int i=0;i<order.length();i++)groups.put(order.getString(i),new ArrayList<JSONObject>());
        JSONArray items=estimate.getJSONArray("lines");double grandTotal=0;boolean approximate=false;
        for(int i=0;i<items.length();i++){JSONObject item=items.getJSONObject(i);String section=item.optString("section");if(!groups.containsKey(section))groups.put(section,new ArrayList<JSONObject>());groups.get(section).add(item);grandTotal+=lineTotal(item);approximate|=item.optBoolean("approximate");}
        int sectionIndex=0;
        for(Map.Entry<String,List<JSONObject>> entry:groups.entrySet()){
            if(entry.getValue().isEmpty())continue;sectionIndex++;
            font(12,true,GREEN);float headingHeight=wrap(sectionIndex+". "+entry.getKey(),RIGHT-LEFT-45).size()*15+16;
            if(y+headingHeight+35+28+40>BOTTOM)newPage();sectionHeader(entry.getKey(),sectionIndex,false);double sectionTotal=0;int number=0;
            for(JSONObject item:entry.getValue()){row(item,++number,entry.getKey(),sectionIndex);sectionTotal+=lineTotal(item);}subtotal(entry.getKey(),Math.round(sectionTotal*100d)/100d,sectionIndex);
        }
        if(y+54>BOTTOM)newPage();roundBox(LEFT,y,RIGHT,y+44,10,GREEN);font(11,true,Color.WHITE);canvas.drawText("Итого стоимость работ",LEFT+11,y+28,paint);roundBox(RIGHT-175,y+5,RIGHT-6,y+39,7,PALE);right(money(Math.round(grandTotal*100d)/100d),RIGHT-172,RIGHT-10,y+29,16,true);y+=59;
        if(approximate){if(y+24>BOTTOM)newPage();font(8.5f,true,APPROX_RED);canvas.drawText("**",LEFT,y,paint);float sw=paint.measureText("**");font(8.5f,false,INK);canvas.drawText(" — Кол-во указано ориентировочно, итоговая стоимость по факту выполненных работ.",LEFT+sw,y,paint);y+=20;}
        String note=estimate.optString("note");font(8.5f,false,INK);List<String> noteLines=new ArrayList<>();if(!note.isEmpty())noteLines.addAll(wrap(note,RIGHT-LEFT-28));noteLines.add("Материалы не включены.");float noteHeight=31+noteLines.size()*12;
        if(noteHeight>BOTTOM-55){if(!note.isEmpty())paragraph(note,8.5f,false,GREEN,6);paragraph("Материалы не включены.",8.5f,false,GREEN,0);}
        else{if(y+noteHeight>BOTTOM)newPage();roundBox(LEFT,y,RIGHT,y+noteHeight,8,PALE);font(9,true,GREEN);canvas.drawText("Примечание",LEFT+12,y+17,paint);font(8.5f,false,INK);float baseline=y+31;for(String line:noteLines){canvas.drawText(line,LEFT+12,baseline,paint);baseline+=12;}y+=noteHeight+8;}
    }
}
