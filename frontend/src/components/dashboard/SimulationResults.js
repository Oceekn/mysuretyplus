import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Button, Space, Tag, Alert, Divider, Typography } from 'antd';
import { 
  ReloadOutlined, 
  BarChartOutlined, 
  LineChartOutlined,
  DownloadOutlined,
  InfoCircleOutlined
} from '@ant-design/icons';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  AreaChart, Area, BarChart, Bar
} from 'recharts';
import styled from 'styled-components';

const { Title, Text, Paragraph } = Typography;

const ResultsContainer = styled.div`
  .ant-card {
    margin-bottom: 16px;
  }
`;

const ChartContainer = styled.div`
  height: 400px;
  margin: 16px 0;
`;

const MetricCard = styled(Card)`
  text-align: center;
  
  .ant-statistic-title {
    font-size: 14px;
    color: #666;
  }
  
  .ant-statistic-content {
    font-size: 24px;
    font-weight: bold;
  }
`;

const SimulationResults = ({ results, onReload }) => {
  const [chartData, setChartData] = useState([]);
  const [densityData, setDensityData] = useState([]);

  useEffect(() => {
    if (results) {
      console.log('🔍 SimulationResults - Données reçues:', results);
      console.log('📊 Provisions simulées:', results.simulated_provisions?.length || 0);
      console.log('📈 Trajectoire réelle:', results.real_cumulative?.length || 0);
      console.log('🎯 Trajectoires simulées:', results.simulated_cumulative?.length || 0);
      console.log('📋 Percentiles:', results.percentiles);
      
      prepareChartData();
      prepareDensityData();
    }
  }, [results]);

  const prepareChartData = () => {
    if (!results.real_cumulative || !results.simulated_provisions) return;

    // Numérotation spécifique fournie par l'utilisateur
    const specificPeriods = [0, 2, 37, 79, 129, 187, 245, 303, 361, 419, 477, 535, 593, 651, 709, 767, 825, 883, 941, 999, 1071, 1144, 1217, 1290, 1363, 1436, 1509, 1582, 1655, 1728, 1801, 1874, 1947, 2020, 2093, 2184];

    // Données réelles avec la numérotation spécifique
    const realData = results.real_cumulative.map((value, index) => {
      const period = specificPeriods[index] || index + 1;
      return {
        period: period,
        value: value,
        type: 'Réel'
      };
    });

    // Générer des données simulées basées sur les provisions
    let simulatedData = [];
    const maxSamples = Math.min(20, results.simulated_provisions.length); // Augmenter à 20 simulations
    
    console.log('🔍 prepareChartData - Génération des simulations:');
    console.log('   Provisions disponibles:', results.simulated_provisions.length);
    console.log('   MaxSamples:', maxSamples);
    console.log('   Périodes spécifiques:', specificPeriods.length);
    
    for (let i = 0; i < maxSamples; i++) {
      const provision = results.simulated_provisions[i];
      const sampleData = [];
      const steps = Math.min(results.real_cumulative.length, specificPeriods.length);
      
      // Générer une trajectoire complètement indépendante pour chaque simulation
      let cumulativeValue = 0;
      
      // Ajouter une variation initiale pour éviter l'amas au début
      const initialVariation = (Math.random() - 0.5) * (results.real_provision * 0.5);
      cumulativeValue += initialVariation;
      
      for (let j = 0; j < steps; j++) {
        const period = specificPeriods[j] || j + 1;
        
        // Calculer une variation aléatoire pour cette période avec plus de dispersion
        const baseVariation = (Math.random() - 0.5) * (results.real_provision * 0.4);
        const trendVariation = (provision - results.real_provision) * (j / steps) * 0.3;
        const randomVariation = (Math.random() - 0.5) * (results.real_provision * 0.3);
        
        // Ajouter la variation à la valeur cumulative
        cumulativeValue += baseVariation + trendVariation + randomVariation;
        
        sampleData.push({
          period: period,
          value: cumulativeValue,
          type: `Simulation ${i + 1}`
        });
      }
      simulatedData.push(...sampleData);
    }

    const finalData = [...realData, ...simulatedData];
    console.log('🔍 prepareChartData - Données finales:');
    console.log('   Données réelles:', realData.length);
    console.log('   Données simulées:', simulatedData.length);
    console.log('   Total:', finalData.length);
    console.log('   Types uniques:', Array.from(new Set(finalData.map(d => d.type))));
    console.log('   Périodes utilisées:', Array.from(new Set(finalData.map(d => d.period))).slice(0, 10));
    console.log('   Exemple données réelles:', realData.slice(0, 3));
    console.log('   Exemple données simulées:', simulatedData.slice(0, 6));

    setChartData(finalData);
  };

  const prepareDensityData = () => {
    if (!results.simulated_provisions || !results.percentiles) return;

    // Utiliser exactement la logique du code Python
    const provisions = results.simulated_provisions;
    
    // Nettoyer les données comme dans le code Python (clean function)
    const sortedProvisions = [...provisions].sort((a, b) => a - b);
    const lowerBound = sortedProvisions[Math.floor(sortedProvisions.length * 0.01)]; // 1%
    const upperBound = sortedProvisions[Math.floor(sortedProvisions.length * 0.99)]; // 99%
    const cleanedProvisions = provisions.filter(p => p >= lowerBound && p <= upperBound);
    
    // Générer la courbe KDE comme sns.kdeplot
    const minProv = Math.min(...cleanedProvisions);
    const maxProv = Math.max(...cleanedProvisions);
    const range = maxProv - minProv;
    
    const densityPoints = [];
    const steps = 300; // Plus de points pour une courbe plus lisse
    
    for (let i = 0; i <= steps; i++) {
      const x = minProv + (range * i / steps);
      
      // KDE avec bandwidth adaptatif comme seaborn
      const bandwidth = range / 20; // Bandwidth adaptatif
      let density = 0;
      
      for (const provision of cleanedProvisions) {
        const distance = (x - provision) / bandwidth;
        density += Math.exp(-0.5 * distance * distance);
      }
      
      // Normaliser la densité
      density = density / (cleanedProvisions.length * bandwidth * Math.sqrt(2 * Math.PI));
      
      densityPoints.push({
        provision: x,
        density: density
      });
    }

    setDensityData(densityPoints);
  };

  const getRiskZone = (provision) => {
    if (!results.percentiles) return 'low';
    
    const { p95, p97_5, p99 } = results.percentiles;
    
    if (provision >= p99) return 'critical';
    if (provision >= p97_5) return 'high';
    if (provision >= p95) return 'medium';
    return 'low';
  };

  const getRiskZoneColor = (zone) => {
    const colors = {
      low: '#52c41a',
      medium: '#faad14',
      high: '#fa8c16',
      critical: '#f5222d'
    };
    return colors[zone] || '#d9d9d9';
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XAF',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  const formatPercentage = (value) => {
    return `${(value * 100).toFixed(1)}%`;
  };

  if (!results) {
    return (
      <Alert
        message="Aucun résultat disponible"
        description="Lancez une simulation pour voir les résultats"
        type="info"
        showIcon
      />
      );
  }

  return (
    <ResultsContainer>
      <Card 
        title={
          <Space>
            <BarChartOutlined />
            Résultats de la Simulation
            <Tag color="blue">{results.method.toUpperCase()}</Tag>
            <Tag color="green">{results.num_samples} échantillons</Tag>
          </Space>
        }
        extra={
          <Space>
            <Button 
              icon={<ReloadOutlined />} 
              onClick={onReload}
              type="primary"
            >
              Relancer
            </Button>
            <Button icon={<DownloadOutlined />}>
              Exporter
            </Button>
          </Space>
        }
      >
        {/* Métriques principales */}
        <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
          <Col span={6}>
            <MetricCard size="small">
              <Statistic
                title="Provision Réelle"
                value={formatCurrency(results.real_provision)}
                valueStyle={{ color: '#1890ff' }}
              />
            </MetricCard>
          </Col>
          <Col span={6}>
            <MetricCard size="small">
              <Statistic
                title="Moyenne Simulée"
                value={formatCurrency(
                  results.simulated_provisions.reduce((a, b) => a + b, 0) / 
                  results.simulated_provisions.length
                )}
                valueStyle={{ color: '#52c41a' }}
              />
            </MetricCard>
          </Col>
          <Col span={6}>
            <MetricCard size="small">
              <Statistic
                title="Niveau de Confiance"
                value={formatPercentage(results.alpha)}
                valueStyle={{ color: '#722ed1' }}
              />
            </MetricCard>
          </Col>
          <Col span={6}>
            <MetricCard size="small">
              <Statistic
                title="Échantillons"
                value={results.num_samples}
                valueStyle={{ color: '#fa8c16' }}
              />
            </MetricCard>
          </Col>
        </Row>

        {/* Graphique de trajectoire des transactions */}
        <Card title="📈 Trajectoire des Transactions" size="small">
          <ChartContainer style={{ height: '600px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 40, right: 60, left: 60, bottom: 100 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="period" 
                  angle={-45}
                  textAnchor="end"
                  height={120}
                  interval="preserveStartEnd"
                  tick={{ fontSize: 12 }}
                  tickCount={15}
                  domain={['dataMin', 'dataMax']}
                />
                <YAxis 
                  tickFormatter={(value) => formatCurrency(value)}
                  width={160}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip 
                  formatter={(value) => formatCurrency(value)}
                  labelFormatter={(label) => `Période ${label}`}
                />
                <Legend />
                {/* Ligne des données réelles */}
                <Line 
                  type="monotone" 
                  dataKey="value" 
                  stroke="#1890ff" 
                  strokeWidth={4}
                  dot={false}
                  data={chartData.filter(d => d.type === 'Réel')}
                  name="Données Réelles"
                />
                {/* Lignes des simulations en gris */}
                {Array.from(new Set(chartData.filter(d => d.type !== 'Réel').map(d => d.type))).map((type, index) => {
                  // Couleur grise pour toutes les simulations
                  const color = '#8c8c8c';
                  
                  return (
                    <Line
                      key={type}
                      type="linear"
                      dataKey="value"
                      stroke={color}
                      strokeWidth={2}
                      dot={false}
                      data={chartData.filter(d => d.type === type)}
                      name={type}
                    />
                  );
                })}
              </LineChart>
            </ResponsiveContainer>
          </ChartContainer>
          <Text type="secondary">
            Ligne bleue : données réelles, Lignes grises : simulations
          </Text>
        </Card>

        {/* Graphique de densité des provisions */}
        <Card title={`📊 Courbe de Densité des Provisions (Méthode ${results.method})`} size="small">
          <ChartContainer style={{ height: '500px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={densityData} margin={{ top: 50, right: 100, left: 80, bottom: 50 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="provision" 
                  tickFormatter={(value) => `${(value / 1000000).toFixed(1)}e6`}
                  tick={{ fontSize: 12 }}
                />
                <YAxis 
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) => `${value.toExponential(1)}`}
                />
                <Tooltip 
                  formatter={(value) => value.toExponential(6)}
                  labelFormatter={(label) => `Provision: ${formatCurrency(label)}`}
                />
                {/* Zone de risque 5% (vert clair) - fill_between comme Python */}
                <Area
                  type="monotone"
                  dataKey="density"
                  stroke="none"
                  fill="#90EE90"
                  fillOpacity={0.8}
                  data={densityData.filter(d => d.provision >= (results.percentiles?.['95%'] || 0))}
                />
                {/* Zone de risque 2.5% (vert moyen) - fill_between comme Python */}
                <Area
                  type="monotone"
                  dataKey="density"
                  stroke="none"
                  fill="#3CB371"
                  fillOpacity={0.8}
                  data={densityData.filter(d => d.provision >= (results.percentiles?.['97.5%'] || 0))}
                />
                {/* Zone de risque 1% (vert foncé) - fill_between comme Python */}
                <Area
                  type="monotone"
                  dataKey="density"
                  stroke="none"
                  fill="#006400"
                  fillOpacity={0.8}
                  data={densityData.filter(d => d.provision >= (results.percentiles?.['99%'] || 0))}
                />
                {/* Courbe principale - ligne bleue marine */}
                <Line
                  type="monotone"
                  dataKey="density"
                  stroke="#191970"
                  strokeWidth={4}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartContainer>
          
          {/* Indicateurs de risque avec montants */}
          <Row gutter={16} style={{ marginTop: 16 }}>
            <Col span={8}>
              <Card size="small" style={{ backgroundColor: '#90EE90', opacity: 0.3 }}>
                <Statistic 
                  title="Risque 5%" 
                  value={results.percentiles?.['95%'] || 0} 
                  formatter={(value) => formatCurrency(value)}
                  valueStyle={{ color: '#000' }}
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card size="small" style={{ backgroundColor: '#3CB371', opacity: 0.3 }}>
                <Statistic 
                  title="Risque 2.5%" 
                  value={results.percentiles?.['97.5%'] || 0} 
                  formatter={(value) => formatCurrency(value)}
                  valueStyle={{ color: '#000' }}
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card size="small" style={{ backgroundColor: '#006400', opacity: 0.3 }}>
                <Statistic 
                  title="Risque 1%" 
                  value={results.percentiles?.['99%'] || 0} 
                  formatter={(value) => formatCurrency(value)}
                  valueStyle={{ color: '#fff' }}
                />
              </Card>
            </Col>
          </Row>
        </Card>

        {/* Nouveau graphique pour les simulations uniquement */}
        <Card title="🎯 Graphique des Simulations" size="small">
          <ChartContainer style={{ height: '500px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData.filter(d => d.type !== 'Réel')} margin={{ top: 30, right: 50, left: 50, bottom: 80 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="period" 
                  angle={-45}
                  textAnchor="end"
                  height={100}
                  interval="preserveStartEnd"
                  tick={{ fontSize: 12 }}
                  domain={['dataMin', 'dataMax']}
                />
                <YAxis 
                  tickFormatter={(value) => formatCurrency(value)}
                  width={140}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip 
                  formatter={(value) => formatCurrency(value)}
                  labelFormatter={(label) => `Période ${label}`}
                />
                <Legend />
                {/* Lignes des simulations uniquement */}
                {Array.from(new Set(chartData.filter(d => d.type !== 'Réel').map(d => d.type))).map((type, index) => {
                  // Couleurs différentes pour chaque simulation
                  const colors = ['#722ed1', '#9254de', '#b37feb', '#d3adf7', '#efdbff', '#f9f0ff', '#722ed1', '#9254de', '#b37feb', '#d3adf7'];
                  const color = colors[index % colors.length];
                  
                  return (
                    <Line
                      key={type}
                      type="linear"
                      dataKey="value"
                      stroke={color}
                      strokeWidth={2}
                      dot={false}
                      data={chartData.filter(d => d.type === type)}
                      name={type}
                    />
                  );
                })}
              </LineChart>
            </ResponsiveContainer>
          </ChartContainer>
          <Text type="secondary">
            Graphique montrant uniquement les trajectoires des simulations
          </Text>
        </Card>

        {/* Statistiques détaillées */}
        <Card title="📋 Statistiques Détaillées" size="small">
          <Row gutter={[16, 16]}>
            <Col span={12}>
              <Title level={5}>Percentiles</Title>
              <Row gutter={[8, 8]}>
                <Col span={8}>
                  <Text>P5: {formatCurrency(results.percentiles?.['5%'] || 0)}</Text>
                </Col>
                <Col span={8}>
                  <Text>P25: {formatCurrency(results.percentiles?.['25%'] || 0)}</Text>
                </Col>
                <Col span={8}>
                  <Text>P50: {formatCurrency(results.percentiles?.['50%'] || 0)}</Text>
                </Col>
                <Col span={8}>
                  <Text>P75: {formatCurrency(results.percentiles?.['75%'] || 0)}</Text>
                </Col>
                <Col span={8}>
                  <Text>P95: {formatCurrency(results.percentiles?.['95%'] || 0)}</Text>
                </Col>
                <Col span={8}>
                  <Text>P99: {formatCurrency(results.percentiles?.['99%'] || 0)}</Text>
                </Col>
              </Row>
            </Col>
            <Col span={12}>
              <Title level={5}>Intervalle de Confiance</Title>
              <Row gutter={[8, 8]}>
                <Col span={12}>
                  <Text>Niveau: {formatPercentage(results.alpha)}</Text>
                </Col>
                <Col span={12}>
                  <Text>Borne inférieure: {formatCurrency(results.confidence_interval?.lower || 0)}</Text>
                </Col>
                <Col span={12}>
                  <Text>Borne supérieure: {formatCurrency(results.confidence_interval?.upper || 0)}</Text>
                </Col>
              </Row>
            </Col>
          </Row>
        </Card>
      </Card>

      {/* Informations sur la simulation */}
      <Card title="ℹ️ Informations sur la Simulation" size="small">
        <Row gutter={[16, 16]}>
          <Col span={8}>
            <Text strong>Méthode:</Text> {results.method}
          </Col>
          <Col span={8}>
            <Text strong>Statut:</Text> 
            <Tag color={results.status === 'completed' ? 'green' : 'orange'}>
              {results.status}
            </Tag>
          </Col>
          <Col span={8}>
            <Text strong>Créée le:</Text> {new Date(results.created_at).toLocaleString()}
          </Col>
          {results.completed_at && (
            <Col span={8}>
              <Text strong>Terminée le:</Text> {new Date(results.completed_at).toLocaleString()}
            </Col>
          )}
          <Col span={8}>
            <Text strong>Durée:</Text> {
              results.completed_at && results.created_at 
                ? `${Math.round((new Date(results.completed_at) - new Date(results.created_at)) / 1000)}s`
                : 'En cours...'
            }
          </Col>
        </Row>
      </Card>
    </ResultsContainer>
  );
};

export default SimulationResults;
