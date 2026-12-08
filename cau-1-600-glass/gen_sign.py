import json,re,base64,os
d=json.load(open('/home/claude/rinaheart/tdytools-gplx/data/questions.json'))[:500]
Q={q['questionNumber']:q for q in d}
A,B,C3=('Cấm ô tô','Cấm ô tô khách và ô tô tải','Cấm ô tô kéo rơ moóc')
nm={301:[A,B,C3],302:[A,B,C3],303:['Cấm mô tô','Cấm ô tô tải','Cấm máy kéo'],304:['Cấm mô tô',A,'Cấm ô tô tải'],305:['Cấm mô tô',A],
306:['Cấm mô tô',A,'Cấm ô tô tải'],307:['Cấm mô tô',A,'Cấm ô tô tải']}
H=['Hết cấm vượt','Cấm vượt','Cấm ô tô tải vượt']
for n in (308,309,310): nm[n]=H
for n in (311,312): nm[n]=H[1:]
for n in (313,314,315): nm[n]=['Cấm rẽ trái','Cấm quay đầu']
nm[316]=['Cấm rẽ trái','Cấm ô tô rẽ trái và quay đầu']
nm[317]=['Cấm rẽ phải','Cấm rẽ phải và quay đầu','Cấm ô tô rẽ phải và quay đầu']
nm[318]=['Cấm rẽ trái','Cấm rẽ trái và quay đầu','Cấm ô tô rẽ trái và quay đầu']
for n in (319,320): nm[n]=['Cấm ô tô quay đầu','Cấm ô tô rẽ trái và quay đầu','Cấm ô tô rẽ phải và quay đầu']
nm[321]=[A,'Cấm xe taxi']
nm[322]=['Cấm rẽ trái','Chỉ dẫn chỗ quay xe']; nm[323]=nm[322]
nm[324]=['Cấm rẽ trái','Hướng phải đi: rẽ trái']
nm[325]=['Đường cấm','Cấm đi ngược chiều','Cấm đỗ xe']; nm[326]=nm[325]
nm[327]=['Cấm đỗ xe','Cấm đỗ xe ngày lẻ','Cấm đỗ xe ngày chẵn']; nm[328]=nm[327]
nm[329]=['Đường cấm','STOP: dừng lại','Cấm đi ngược chiều']
nm[330]=['Đường cấm','STOP: dừng lại']
nm[331]=['Cấm ô tô tải','Cấm ô tô tải trên 2,5 t','Cấm xe chở hàng nguy hiểm']
nm[332]=['Cấm xe lam','Cấm xe xích lô máy','Cấm xe xích lô']; nm[333]=nm[332]
nm[334]=['Cấm súc vật vận tải hàng hóa / hành khách']
nm[335]=['Hạn chế tốc độ tối đa ban đêm: 70 km/h']
HB=['Hạn chế chiều cao 3,5 m','Hạn chế tải trọng trục 7 t','Hạn chế tải trọng toàn bộ 10 t']
for n in range(336,340): nm[n]=HB
nm[340]=['Cấm xe kéo rơ moóc','Cấm máy kéo']
nm[341]=['Cấm xe kéo rơ moóc','Cấm máy kéo','Cấm ô tô tải']; nm[342]=['Cấm xe kéo rơ moóc','Cấm máy kéo',A]; nm[343]=nm[341]
for n in (344,345,346): nm[n]=['Cấm ô tô, mô tô — biển phụ ↔']
nm[347]=['Cấm bóp còi — biển phụ 500 m']; nm[348]=nm[347]
for n in (349,350): nm[n]=['Biển phụ: ô tô','Biển phụ: mô tô','Biển phụ: ô tô tải']
KN={'pC':'Biển phụ: ô tô','pM':'Biển phụ: mô tô','pT':'Biển phụ: ô tô tải','gap800':'Giữ cự ly tối thiểu 8 m — đoạn đường dài 800 m','gap200':'Giữ cự ly tối thiểu 8 m — còn cách 200 m','noStopR':'Cấm dừng và đỗ xe — theo hướng mũi tên (bên phải)','len14':'Hạn chế chiều dài xe 14 m','w32':'Hạn chế chiều ngang xe 3,2 m','noBus':'Cấm ô tô khách','night70':'Tốc độ tối đa ban đêm 70 km/h (22h–5h)','max50':'Tốc độ tối đa 50 km/h','min60':'Tốc độ tối thiểu 60 km/h','urbanStart':'Bắt đầu khu đông dân cư','urbanEnd':'Hết khu đông dân cư','priorityRoad':'Đường ưu tiên','highwayEnd':'Hết đường cao tốc','endMotor':'Hết đường dành cho xe cơ giới','warnGen':'Biển cảnh báo (tam giác vàng)','highwayLanes':'Đường cao tốc phân làn: 120 / 60 km/h','pedWarn':'Đường người đi bộ cắt ngang','noPed':'Cấm người đi bộ','pedOnly':'Đường dành cho người đi bộ','bikePath':'Đường dành cho xe thô sơ','noBike':'Cấm xe đạp','bikeWarn':'Cảnh báo: có xe đạp cắt ngang','railBarrier':'Giao nhau với đường sắt có rào chắn','give':'Nhường đường','trafficLight':'Giao nhau có tín hiệu đèn','crossTwoWay':'Giao nhau với đường hai chiều','xCross':'Cọc chữ X: giao vuông góc với đường sắt','xMulti':'Cọc chữ X: giao với nhiều đường sắt','railLoco':'Giao nhau với đường sắt không có rào chắn','tram':'Giao nhau với đường tàu điện','hump':'Biển cảnh báo khác','arch':'Cửa chui','tunnel':'Đường hầm','bar1':'Cọc báo trước chỗ giao đường sắt (1 vạch)','bar2':'Cọc báo trước chỗ giao đường sắt (2 vạch)','bar3':'Cọc báo trước chỗ giao đường sắt (3 vạch)','crossNoPri':'Giao nhau với đường không ưu tiên','endPriority':'Hết đoạn đường ưu tiên','narrowBoth':'Đường bị thu hẹp cả hai bên','narrowOne':'Đường bị thu hẹp một bên','curveR':'Chỗ ngoặt nguy hiểm','crossEqual':'Giao nhau với đường cùng cấp','twoWayW':'Đường hai chiều','narrowYield':'Nhường đường cho xe ngược chiều qua đường hẹp','narrowPri':'Được ưu tiên qua đường hẹp','dualStart':'Đường đôi','dualEnd':'Kết thúc đường đôi','obstFork':'Chú ý chướng ngại vật','obstCurve':'Chú ý chướng ngại vật','escapeAhead':'Báo trước làn thoát xe khẩn cấp (3,5 km)','escape':'Làn thoát xe khẩn cấp (2 km)'}
QK={351:'pC pM pT',352:'gap800 gap200',353:'gap800 gap200',354:'noStopR',355:'noStopR',356:'len14',357:'len14',358:'noBus',359:'w32',360:'night70 max50',361:'urbanStart urbanEnd',362:'min60 max50',363:'priorityRoad highwayEnd endMotor',364:'max50',365:'warnGen highwayLanes',366:'min60',367:'pedWarn noPed pedOnly',368:'pedWarn noPed pedOnly',369:'bikePath noBike bikeWarn',370:'railBarrier give trafficLight',371:'railBarrier give trafficLight',372:'railBarrier give trafficLight',373:'railBarrier crossTwoWay xCross',374:'railBarrier railLoco xCross',375:'railLoco give tram',376:'hump arch tunnel',377:'xCross xMulti',378:'xCross xMulti bar1',379:'bar1 bar2 bar3',380:'crossNoPri give endPriority',381:'crossNoPri give priorityRoad',382:'crossNoPri give priorityRoad',383:'crossNoPri give priorityRoad',384:'narrowBoth narrowOne curveR',385:'dualEnd narrowOne narrowBoth',386:'crossEqual crossNoPri give',387:'crossEqual crossNoPri give',388:'crossEqual crossNoPri give',389:'twoWayW narrowYield narrowPri',390:'twoWayW narrowYield narrowPri',391:'twoWayW narrowYield narrowPri',392:'narrowPri dualStart dualEnd',393:'twoWayW crossTwoWay dualStart',394:'twoWayW dualStart dualEnd',395:'crossTwoWay dualStart crossEqual',396:'crossEqual twoWayW dualEnd',397:'twoWayW crossTwoWay crossEqual',398:'dualEnd obstFork obstCurve',399:'escapeAhead escape',400:'arch tunnel hump'}
for n,v in QK.items(): nm[n]=[KN[k] for k in v.split()]
exec(open('gen_sign_b.py').read())
exec(open('gen_sign_c.py').read())
HL={338:1,339:2,341:0,445:0,446:2,458:0}
WARN={301,303,304,305,343,401}
KIND={n:v.split() for n,v in QK.items()}
out={}
U={};UL=[]
for n in range(301,486):
    q=Q[n]; txt=q['content']
    cor=[i for i,o in enumerate(q['options']) if o['isCorrect']][0]
    ct=re.sub(r'\s+',' ',re.split(r'\s{3,}',q['options'][cor]['text'].strip())[0]).strip()
    k=len(nm[n]); ok=None
    if re.search(r'(iển (báo )?nào|ạch (kẻ đường |mũi tên chỉ hướng trên mặt đường )?nào|ạch kẻ đường nào)',txt):
        t=ct.lower()
        if 'cả' in t: ok=[True]*k
        else:
            s=set(); [s.update(int(g) for g in m.groups() if g) for m in re.finditer(r'(?:biển|vạch) (?:số )?(\d)(?:\s*(?:và|,)\s*(?:biển |vạch )?(\d))?',t)]; ok=[(i+1) in s for i in range(k)]
    if n in OKX: ok=OKX[n]
    imgs=[]; dims=[]
    for i in range(0 if n in MK else k):
        p=(f'signs/{n}_{i+1}.png' if n<=350 else f'signs2/{n}_{i+1}.png' if n<=400 else f'signs3/{n}_{i+1}.png' if n<=450 else f'signs4/{n}_{i+1}.png')
        from PIL import Image; import hashlib,io
        im=Image.open(p).convert('RGBA'); dims.append(list(im.size))
        q8=im.quantize(colors=48,method=Image.Quantize.FASTOCTREE); bio=io.BytesIO(); q8.save(bio,'PNG',optimize=True); b=bio.getvalue()
        h=hashlib.md5(b).hexdigest()
        if h not in U: U[h]=len(UL); UL.append('data:image/png;base64,'+base64.b64encode(b).decode())
        imgs.append(U[h])
    TT={356:'Xe ô tô sơ mi rơ moóc dài hơn 14 m (kể cả hàng) có được vào không?',357:'Xe chở hàng thò quá thùng 10% mỗi phía, tổng dài nhỏ hơn trị số trên biển: có được vào không?',361:'Biển nào báo bắt đầu đoạn đường vào khu dân cư?',385:'Biển nào: giảm tốc, chú ý xe ngược chiều, xe phía đường hẹp phải nhường?',301:'Biển nào cấm xe cơ giới, trừ xe máy 2 bánh, xe gắn máy, xe ưu tiên?',336:'Xe ưu tiên có tải trọng/chiều cao vượt chỉ số trên biển có được qua không?',330:'Biển nào cấm mọi xe cơ giới và thô sơ, trừ xe ưu tiên?'}
    out[n]=dict(kinds=KIND.get(n),names=nm[n],ok=ok,hl=HL.get(n),title=TT.get(n,re.sub(r'\s+',' ',txt)),fin=f'Đáp án {cor+1}: '+ct[:70],warn=n in WARN,imgs=imgs,dims=dims)
open('src/signdata.js','w').write('export const SD='+json.dumps(out,ensure_ascii=False)+';export const IM='+json.dumps(UL)+';')
print(os.path.getsize('src/signdata.js')//1024,'KB'); print({n:out[n]['ok'] for n in (327,328,310,342)})
