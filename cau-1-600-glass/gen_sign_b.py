KN.update({
'bVong':'Cầu vồng','bHep':'Cầu hẹp','bQuay':'Cầu quay – cầu cất','bKeA':'Kè, vực sâu phía trước','bKeX':'Kè, vực sâu (hình khác)','bKeL':'Kè, vực sâu bên đường phía trái','bKeR':'Kè, vực sâu bên đường phía phải',
'bLat':'Chỗ ngoặt nguy hiểm, có nguy cơ lật xe','bTron':'Đường trơn','bPha':'Bến phà','bLe':'Lề đường nguy hiểm','bTC':'Đang thi công sửa chữa','bDaLo':'Đá lở','bDaVang':'Mặt đường rời rạc, đá văng',
'bUnt':'Hay ùn tắc giao thông','bTN':'Hay xảy ra tai nạn','bHam':'Đường hầm','bPed':'Người đi bộ cắt ngang','bKid':'Trẻ em','bPedRoad':'Đường dành cho người đi bộ','bBike':'Người đi xe đạp cắt ngang',
'bGio':'Gió ngang','bDx':'Dốc xuống nguy hiểm','bDl':'Dốc lên nguy hiểm','bOga':'Đường có ổ gà, lồi lõm','bGom':'Gồ giảm tốc','bNen':'Nền đường yếu','bCow':'Súc vật qua đường','bDien':'Đường dây điện cắt ngang',
'lane3':'Tốc độ tối đa theo từng làn (80–60–50)','laneMix':'Làn theo loại xe và tốc độ tối đa','carRd':'Đường dành cho ô tô','carRdEnd':'Hết đường dành cho ô tô','carMoRd':'Đường dành cho ô tô và mô tô','carMoEnd':'Hết đường dành cho ô tô và mô tô',
'laneDir':'Số làn và hướng đi mỗi làn','dirS':'Hướng đi thẳng phải theo','dirT':'Hướng phải đi: rẽ trái hoặc rẽ phải','dirOne':'Đường một chiều','endMax':'Hết tốc độ tối đa 50 km/h','endAll':'Hết mọi lệnh cấm','endMin':'Hết tốc độ tối thiểu 60 km/h','endOvt':'Hết cấm vượt',
'dirL':'Hướng phải đi: rẽ trái','dirLR':'Hướng phải đi: rẽ trái hoặc rẽ phải','dirSL':'Hướng phải đi: đi thẳng hoặc rẽ trái','dirSR':'Hướng phải đi: đi thẳng hoặc rẽ phải','uA':'Chỗ quay xe (kiểu chữ U)','uB':'Chỗ quay xe (kiểu vòng)',
'zNoPark':'Khu vực cấm đỗ xe','zNoParkT':'Khu vực cấm đỗ xe theo giờ 6:00–18:00','roadName':'Tên đường đối ngoại (AH112)','zEndNoParkT':'Hết khu vực cấm đỗ xe theo giờ','zEndNoPark':'Hết khu vực cấm đỗ xe','zEndPark':'Hết khu vực được đỗ xe','zSpeed':'Khu vực hạn chế tốc độ tối đa 50 km/h',
'bLaneCar':'Làn đường dành cho ô tô con','bLaneAhead':'Phía trước có làn đường dành cho ô tô khách','bLaneTurn':'Rẽ ra đường có làn dành cho ô tô khách','deadR':'Đường cụt bên phải','deadL':'Đường cụt bên trái','deadAhead':'Đường cụt phía trước','footUp':'Cầu vượt cho người đi bộ','footDown':'Hầm chui cho người đi bộ'})
Q4={}
for n in (401,402): Q4[n]='bVong bHep bQuay'
Q4.update({403:'bKeA bKeX bKeX',404:'bKeX bKeX bKeL',405:'bKeX bKeR bKeX',406:'bLat bTron bPha',407:'bKeX bLe bLat',408:'bTC bDaLo bDaVang',409:'bUnt bTN bLat',410:'bHam bUnt bTN',411:'bPed bKid',412:'bPed bPedRoad bKid',413:'bPed bKid bBike',414:'bGio bLat',415:'bDx bDl',416:'bDx bDl',417:'bLat',418:'bPha',419:'bOga',420:'bGom',421:'bNen',422:'bDaLo bDaLo',423:'bDaVang',424:'bCow',425:'bDien',426:'lane3 laneMix',427:'lane3 laneMix',428:'carRd carRdEnd',429:'carRd carRdEnd',430:'carMoRd carMoEnd',431:'laneDir',432:'dirS dirT',433:'dirS dirOne',434:'dirS dirOne'})
for n in (435,436,437,439): Q4[n]='endMax endAll endMin'
Q4.update({438:'endMax endAll endOvt',440:'dirL dirLR dirSL',441:'dirL dirLR dirSR',442:'dirL dirLR dirSR',443:'uA uB',444:'zNoPark zNoParkT roadName',445:'zEndNoParkT zEndNoPark zEndPark',446:'zNoPark zEndPark zSpeed',447:'bLaneCar bLaneAhead bLaneTurn',448:'bLaneCar bLaneAhead bLaneTurn',449:'deadR deadL deadAhead',450:'footUp footDown'})
for n,v in Q4.items(): nm[n]=[KN[k] for k in v.split()]; QK[n]=v
OKX={422:[True,True]}
HL.update({445:0,446:2}) if False else None
