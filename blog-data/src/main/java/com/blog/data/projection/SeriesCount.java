package com.blog.data.projection;

/** 某个专栏的章节数量统计。 */
public class SeriesCount {

    private Long seriesId;
    private Long count;

    public Long getSeriesId() { return seriesId; }
    public void setSeriesId(Long seriesId) { this.seriesId = seriesId; }
    public Long getCount() { return count; }
    public void setCount(Long count) { this.count = count; }
}
