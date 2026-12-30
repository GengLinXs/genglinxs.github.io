---
permalink: /
title: "Hi! This is Haotian Yang"
title_zh: "你好！我是杨昊天"
author_profile: true
qa_public: true
redirect_from:
  - /about/
  - /about.html
---

<div class="en-only home-intro" markdown="1">

I'm currently a senior undergraduate student at Tongji University and I'm expected to join Tsinghua University in 2027.

## Education

### <img src="/images/logos/tsinghua.svg" class="uni-logo" alt=""> Tsinghua University

**Doctor of Philosophy** · *Sep. 2027 – Jun. 2032*  
**Chemical Engineering and Technology**

### <img src="/images/logos/ntu.svg" class="uni-logo" alt=""> National Taiwan University

**Exchange Student** · *Feb. 2024 – Jun. 2024*  
**Mechanical Engineering**

### <img src="/images/logos/tongji.svg" class="uni-logo" alt=""> Tongji University

**Bachelor of Engineering** · *Sep. 2022 – Jun. 2027*  
**Automotive Engineering, Automotive Power Engineering**

## Research Experiences

Areas that fascinate me include the simulation, design, and optimization of rechargeable ion batteries and energy storage systems.

### <img src="/images/logos/tsinghua.svg" class="uni-logo" alt=""> Tsinghua University — Institute of Nuclear and New Energy Technology

**Ph.D. Student** · *Sep. 2026 – Present*

- Division of New Energy Material and Chemical Engineering, supervised by Associate Research Professor Li Wang.
- Numerical modeling and simulation of thermal runaway behaviors of Ni-rich batteries and battery packs.

### <img src="/images/logos/nus.svg" class="uni-logo" alt=""> National University of Singapore — College of Design and Engineering

**Visiting Student** · *May 2026 – Jul. 2026*

- Design and Engineering for the Next-Gen materials (DENG) Group, supervised by Assist. Prof. Zeyu Deng.
- Full scholarship offer holder of Internship and Research Immersion in Singapore (IRIS)@NUS.
- Pressure-induced current concentration and defect formation within solid-state electrolytes, and lithium dendrite growth simulation via the phase-field method.

### <img src="/images/logos/tsinghua.svg" class="uni-logo" alt=""> Tsinghua University — School of Vehicle and Mobility

**Intern** · *Apr. 2025 – Dec. 2025*

- Electrochemical Power Source Laboratory, supervised by Prof. Jianbo Zhang.
- Coupled LBM and DEM simulation of the formation and drying of PEM fuel cell catalyst layer structures.

### <img src="/images/logos/ntu.svg" class="uni-logo" alt=""> National Taiwan University — Department of Chemical Engineering

**Intern** · *Feb. 2024 – Jun. 2024*

- Electrochemistry and Semiconductor Physics Laboratory, supervised by Prof. Chia-Chin Chen.
- FEM simulation and high-precision geometrical reconstruction of NCM cathodes.

### <img src="/images/logos/tongji.svg" class="uni-logo" alt=""> Tongji University — College of Automotive and Energy Engineering

**Undergraduate Research Assistant** · *Aug. 2023 – Present*

- Integrated Electrochemical Kinetics Group, supervised by Prof. Liming Jin.
- Electrochemical kinetics modification of ultra-thick electrodes; solvent-free electrode preparation; FEM for battery simulation and performance prediction.

</div>

<div class="zh-only home-intro" markdown="1">

我目前是同济大学的一名本科生，预计将于2027年进入清华大学直接攻读博士学位。

## 教育经历

### <img src="/images/logos/tsinghua.svg" class="uni-logo" alt=""> 清华大学

**工学博士** · *2027.09 – 2032.06*  
**主修化学工程与技术**

### <img src="/images/logos/ntu.svg" class="uni-logo" alt=""> 台湾大学

**交换生** · *2024.02 – 2024.06*  
**主修机械工程学**

### <img src="/images/logos/tongji.svg" class="uni-logo" alt=""> 同济大学

**工学学士** · *2022.09 – 2027.06*  
**主修车辆工程（汽车），车用动力工程方向**

## 科研经历

我感兴趣的领域包括可充电离子电池与储能器件的仿真、设计与优化。

### <img src="/images/logos/tsinghua.svg" class="uni-logo" alt=""> 清华大学 — 核能与新能源技术研究院

**博士研究生** · *2026.09 – 至今*

- 新型能源及材料化工研究室，导师王莉副研究员。
- 富镍电池及电池组热失控行为的数值建模与仿真。

### <img src="/images/logos/nus.svg" class="uni-logo" alt=""> 新加坡国立大学 — 设计与工程学院

**访问学生** · *2026.05 – 2026.07*

- 获新加坡科研实习项目（IRIS@NUS）全额奖学金资助。
- 下一代材料设计与工程（DENG）课题组，导师 Assist. Prof. Zeyu Deng。
- 固态电解质中压力诱导的电流集中与缺陷，以及锂枝晶生长的相场法模拟。

### <img src="/images/logos/tsinghua.svg" class="uni-logo" alt=""> 清华大学 — 车辆与运载学院

**实习生** · *2025.04 – 2025.12*

- 电化学源实验室，导师张剑波教授。
- PEM 燃料电池催化层成型与干燥的 LBM–DEM 耦合模拟。

### <img src="/images/logos/ntu.svg" class="uni-logo" alt=""> 台湾大学 — 化学工程学系

**实习生** · *2024.02 – 2024.06*

- 电化学与半导体物理实验室，导师Asso. Prof. Chia-Chin Chen。
- NCM 正极的 FEM 仿真与高精度几何重构。

### <img src="/images/logos/tongji.svg" class="uni-logo" alt=""> 同济大学 — 汽车与能源工程学院

**本科生科研助理** · *2023.08 – 至今*

- 集成电化学动力学课题组，导师金黎明副教授。
- 超厚电极的电化学动力学改性；无溶剂电极制备；用于电池机理解析与性能预测的有限元仿真。

</div>

<h2 class="en-only">News</h2>
<h2 class="zh-only">最新动态</h2>

{% assign papers = site.publications | where: "pubtype", "journal" %}
{% assign posts = site.posts %}
{% assign news = '' | split: '' %}
{% for p in papers %}{% assign news = news | push: p %}{% endfor %}
{% for p in posts %}{% assign news = news | push: p %}{% endfor %}
{% assign news = news | sort: "date" | reverse %}

<div class="news-grid">
{% for item in news limit: 3 %}
  {% include news-card.html %}
{% endfor %}
</div>

{% include qa.html mode="home" limit=3 %}
